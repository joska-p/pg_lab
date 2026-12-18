import { OrbitControls } from '@repo/glaze3d/controls';
import { AmbientLight, DirectionalLight, Group, PerspectiveCamera } from '@repo/glaze3d/core';
import { Renderer } from '@repo/glaze3d/renderer';
import { useEffect, useRef } from 'react';

import { buildMolMesh } from '../lib/buildMolMesh';
import type { ViewerRef } from '../lib/pattern/viewer';
import {
    isPerfEnabled,
    isRotateDisabled,
    perfLoopEnter,
    perfLoopExit,
    recordMolFrame,
} from '../lib/perf';
import { useMoleculeCurrent } from '../stores/moleculeStore';

// 3D viewer (UC A2/A3/A4): owns the glaze3d scene — camera, lights,
// molecule group, renderer, controls, RAF loop. The molecule itself comes
// from moleculeStore; pattern integration (S9) reads the camera separately
// through viewerRef (glaze3d itself never knows about the pattern).
export function MolCanvas({ viewerRef }: { viewerRef?: ViewerRef }) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const molGroupRef = useRef<Group | null>(null);
    const molecule = useMoleculeCurrent();

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const scene = new Group();
        const camera = new PerspectiveCamera(40, 1, 0.01, 200);

        camera.position.set(4, 3, 11);
        scene.add(camera);

        const molGroup = new Group();

        molGroupRef.current = molGroup;
        scene.add(molGroup);

        scene.add(new AmbientLight(0xffffff, 0.5));
        const keyLight = new DirectionalLight(0xffffff, 1.2);

        keyLight.position.set(5, 8, -6);
        camera.add(keyLight);
        const fillLight = new DirectionalLight(0x88aaff, 0.4);

        fillLight.position.set(-4, -2, -4);
        camera.add(fillLight);
        const rimLight = new DirectionalLight(0x44ccff, 0.25);

        rimLight.position.set(0, -5, 5);
        camera.add(rimLight);

        const renderer = new Renderer({ canvas, antialias: true, alpha: true });

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor([0, 0, 0], 0);

        const controls = new OrbitControls(camera, canvas, {
            enablePan: false,
            enableZoom: false,
            // Dev-only `?norotate=1` freezes autoRotate (P2 discriminating test:
            // the pattern early-out should then freeze redraws and fps recover).
            autoRotate: !isRotateDisabled(),
            autoRotateSpeed: 0.75,
            enableDamping: true,
            dampingFactor: 0.07,
        });

        if (viewerRef) {
            // Stable handle: mutate fields, never replace the object — PatternCanvas
            // may have already registered requestPatternDraw (mount order:
            // Pattern before Mol in the overlay). Replacing would drop it.
            if (viewerRef.current) {
                viewerRef.current.camera = camera;
                viewerRef.current.controls = controls;
            } else {
                viewerRef.current = { camera, controls, requestPatternDraw: null };
            }
        }

        const resizeMol = () => {
            const rect = canvas.getBoundingClientRect();
            const w = Math.round(rect.width);
            const h = Math.round(rect.height);

            if (!w || !h) {
                return;
            }

            renderer.setSize(w, h);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        };

        resizeMol();
        window.addEventListener('resize', resizeMol);

        let rafId = 0;
        let disposed = false;
        const perf = isPerfEnabled();

        if (perf) {
            perfLoopEnter();
        }

        const loop = () => {
            if (disposed) {
                return;
            }

            rafId = requestAnimationFrame(loop);

            try {
                controls.update();
                const t0 = perf ? performance.now() : 0;

                renderer.render(scene, camera);

                if (perf) {
                    recordMolFrame(
                        performance.now() - t0,
                        molGroup.children.length,
                        canvas.width,
                        canvas.height,
                    );
                }

                // P2: single RAF owner — the pattern redraws on demand through the
                // callback it registered (throttle + angle early-out live there).
                viewerRef?.current?.requestPatternDraw?.();
            } catch {
                // WebGL context may be temporarily lost; keep the loop alive.
            }
        };

        rafId = requestAnimationFrame(loop);

        // Page lifecycle (cf. mol-demo.js pageshow): after a bfcache restore
        // the pending RAF may be gone — resize and make sure the loop ticks
        // again. Cancelling first keeps a single loop when nothing was lost.
        const onPageShow = (e: PageTransitionEvent) => {
            resizeMol();

            if (e.persisted && !disposed) {
                cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(loop);
            }
        };

        window.addEventListener('pageshow', onPageShow);

        return () => {
            disposed = true;
            cancelAnimationFrame(rafId);

            if (perf) {
                perfLoopExit();
            }

            window.removeEventListener('resize', resizeMol);
            window.removeEventListener('pageshow', onPageShow);
            controls.dispose();
            molGroupRef.current = null;

            // Clear our own fields only — the handle object is shared and stable
            // (owned by App); nulling it would drop PatternCanvas's callback.
            if (viewerRef?.current) {
                viewerRef.current.camera = null;
                viewerRef.current.controls = null;
            }
        };
    }, [viewerRef]);

    useEffect(() => {
        const molGroup = molGroupRef.current;

        if (molecule !== null && molGroup !== null) {
            buildMolMesh(molGroup, molecule);
        }
    }, [molecule]);

    return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', zIndex: '100' }} />;
}
