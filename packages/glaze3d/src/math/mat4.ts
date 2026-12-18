import { getOrThrow } from '../core/getOrThrow';
import type { Quat } from './quat';
import type { Vec3 } from './vec3';

export class Mat4 {
    elements: Float32Array;

    constructor() {
        this.elements = new Float32Array(16);
        this.elements[0] = 1;
        this.elements[5] = 1;
        this.elements[10] = 1;
        this.elements[15] = 1;
    }

    static identity(): Mat4 {
        return new Mat4();
    }

    static perspective(fovYRadians: number, aspect: number, near: number, far: number): Mat4 {
        const f = 1 / Math.tan(fovYRadians / 2);
        const nf = 1 / (near - far);
        const m = new Mat4();
        const te = m.elements;

        te[0] = f / aspect;
        te[1] = 0;
        te[2] = 0;
        te[3] = 0;
        te[4] = 0;
        te[5] = f;
        te[6] = 0;
        te[7] = 0;
        te[8] = 0;
        te[9] = 0;
        te[10] = (far + near) * nf;
        te[11] = -1;
        te[12] = 0;
        te[13] = 0;
        te[14] = 2 * far * near * nf;
        te[15] = 0;

        return m;
    }

    copy(m: Mat4): this {
        this.elements.set(m.elements);

        return this;
    }

    clone(): Mat4 {
        return new Mat4().copy(this);
    }

    compose(position: Vec3, rotation: Quat, scale?: Vec3): this {
        const te = this.elements;
        const x = rotation.x;
        const y = rotation.y;
        const z = rotation.z;
        const w = rotation.w;
        const x2 = x + x;
        const y2 = y + y;
        const z2 = z + z;
        const xx = x * x2;
        const xy = x * y2;
        const xz = x * z2;
        const yy = y * y2;
        const yz = y * z2;
        const zz = z * z2;
        const wx = w * x2;
        const wy = w * y2;
        const wz = w * z2;
        const sx = scale?.x ?? 1;
        const sy = scale?.y ?? 1;
        const sz = scale?.z ?? 1;

        te[0] = (1 - (yy + zz)) * sx;
        te[1] = (xy + wz) * sx;
        te[2] = (xz - wy) * sx;
        te[3] = 0;
        te[4] = (xy - wz) * sy;
        te[5] = (1 - (xx + zz)) * sy;
        te[6] = (yz + wx) * sy;
        te[7] = 0;
        te[8] = (xz + wy) * sz;
        te[9] = (yz - wx) * sz;
        te[10] = (1 - (xx + yy)) * sz;
        te[11] = 0;
        te[12] = position.x;
        te[13] = position.y;
        te[14] = position.z;
        te[15] = 1;

        return this;
    }

    multiply(m: Mat4): this {
        return this.multiplyMatrices(this, m);
    }

    multiplyMatrices(a: Mat4, b: Mat4): this {
        const ae = a.elements;
        const be = b.elements;
        const te = this.elements;

        const a11 = getOrThrow(ae, 0);
        const a12 = getOrThrow(ae, 4);
        const a13 = getOrThrow(ae, 8);
        const a14 = getOrThrow(ae, 12);
        const a21 = getOrThrow(ae, 1);
        const a22 = getOrThrow(ae, 5);
        const a23 = getOrThrow(ae, 9);
        const a24 = getOrThrow(ae, 13);
        const a31 = getOrThrow(ae, 2);
        const a32 = getOrThrow(ae, 6);
        const a33 = getOrThrow(ae, 10);
        const a34 = getOrThrow(ae, 14);
        const a41 = getOrThrow(ae, 3);
        const a42 = getOrThrow(ae, 7);
        const a43 = getOrThrow(ae, 11);
        const a44 = getOrThrow(ae, 15);

        const b11 = getOrThrow(be, 0);
        const b12 = getOrThrow(be, 4);
        const b13 = getOrThrow(be, 8);
        const b14 = getOrThrow(be, 12);
        const b21 = getOrThrow(be, 1);
        const b22 = getOrThrow(be, 5);
        const b23 = getOrThrow(be, 9);
        const b24 = getOrThrow(be, 13);
        const b31 = getOrThrow(be, 2);
        const b32 = getOrThrow(be, 6);
        const b33 = getOrThrow(be, 10);
        const b34 = getOrThrow(be, 14);
        const b41 = getOrThrow(be, 3);
        const b42 = getOrThrow(be, 7);
        const b43 = getOrThrow(be, 11);
        const b44 = getOrThrow(be, 15);

        te[0] = a11 * b11 + a12 * b21 + a13 * b31 + a14 * b41;
        te[4] = a11 * b12 + a12 * b22 + a13 * b32 + a14 * b42;
        te[8] = a11 * b13 + a12 * b23 + a13 * b33 + a14 * b43;
        te[12] = a11 * b14 + a12 * b24 + a13 * b34 + a14 * b44;

        te[1] = a21 * b11 + a22 * b21 + a23 * b31 + a24 * b41;
        te[5] = a21 * b12 + a22 * b22 + a23 * b32 + a24 * b42;
        te[9] = a21 * b13 + a22 * b23 + a23 * b33 + a24 * b43;
        te[13] = a21 * b14 + a22 * b24 + a23 * b34 + a24 * b44;

        te[2] = a31 * b11 + a32 * b21 + a33 * b31 + a34 * b41;
        te[6] = a31 * b12 + a32 * b22 + a33 * b32 + a34 * b42;
        te[10] = a31 * b13 + a32 * b23 + a33 * b33 + a34 * b43;
        te[14] = a31 * b14 + a32 * b24 + a33 * b34 + a34 * b44;

        te[3] = a41 * b11 + a42 * b21 + a43 * b31 + a44 * b41;
        te[7] = a41 * b12 + a42 * b22 + a43 * b32 + a44 * b42;
        te[11] = a41 * b13 + a42 * b23 + a43 * b33 + a44 * b43;
        te[15] = a41 * b14 + a42 * b24 + a43 * b34 + a44 * b44;

        return this;
    }

    invert(): this {
        const te = this.elements;
        const n11 = getOrThrow(te, 0);
        const n21 = getOrThrow(te, 1);
        const n31 = getOrThrow(te, 2);
        const n41 = getOrThrow(te, 3);
        const n12 = getOrThrow(te, 4);
        const n22 = getOrThrow(te, 5);
        const n32 = getOrThrow(te, 6);
        const n42 = getOrThrow(te, 7);
        const n13 = getOrThrow(te, 8);
        const n23 = getOrThrow(te, 9);
        const n33 = getOrThrow(te, 10);
        const n43 = getOrThrow(te, 11);
        const n14 = getOrThrow(te, 12);
        const n24 = getOrThrow(te, 13);
        const n34 = getOrThrow(te, 14);
        const n44 = getOrThrow(te, 15);

        const t11 =
            n23 * n34 * n42 -
            n24 * n33 * n42 +
            n24 * n32 * n43 -
            n22 * n34 * n43 -
            n23 * n32 * n44 +
            n22 * n33 * n44;
        const t12 =
            n14 * n33 * n42 -
            n13 * n34 * n42 -
            n14 * n32 * n43 +
            n12 * n34 * n43 +
            n13 * n32 * n44 -
            n12 * n33 * n44;
        const t13 =
            n13 * n24 * n42 -
            n14 * n23 * n42 +
            n14 * n22 * n43 -
            n12 * n24 * n43 -
            n13 * n22 * n44 +
            n12 * n23 * n44;
        const t14 =
            n14 * n23 * n32 -
            n13 * n24 * n32 -
            n14 * n22 * n33 +
            n12 * n24 * n33 +
            n13 * n22 * n34 -
            n12 * n23 * n34;

        const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;

        if (det === 0) {
            return this;
        }

        const detInv = 1 / det;

        te[0] = t11 * detInv;
        te[1] =
            (n24 * n33 * n41 -
                n23 * n34 * n41 -
                n24 * n31 * n43 +
                n21 * n34 * n43 +
                n23 * n31 * n44 -
                n21 * n33 * n44) *
            detInv;
        te[2] =
            (n22 * n34 * n41 -
                n24 * n32 * n41 +
                n24 * n31 * n42 -
                n21 * n34 * n42 -
                n22 * n31 * n44 +
                n21 * n32 * n44) *
            detInv;
        te[3] =
            (n23 * n32 * n41 -
                n22 * n33 * n41 -
                n23 * n31 * n42 +
                n21 * n33 * n42 +
                n22 * n31 * n43 -
                n21 * n32 * n43) *
            detInv;

        te[4] = t12 * detInv;
        te[5] =
            (n13 * n34 * n41 -
                n14 * n33 * n41 +
                n14 * n31 * n43 -
                n11 * n34 * n43 -
                n13 * n31 * n44 +
                n11 * n33 * n44) *
            detInv;
        te[6] =
            (n14 * n32 * n41 -
                n12 * n34 * n41 -
                n14 * n31 * n42 +
                n11 * n34 * n42 +
                n12 * n31 * n44 -
                n11 * n32 * n44) *
            detInv;
        te[7] =
            (n12 * n33 * n41 -
                n13 * n32 * n41 +
                n13 * n31 * n42 -
                n11 * n33 * n42 -
                n12 * n31 * n43 +
                n11 * n32 * n43) *
            detInv;

        te[8] = t13 * detInv;
        te[9] =
            (n14 * n23 * n41 -
                n13 * n24 * n41 -
                n14 * n21 * n43 +
                n11 * n24 * n43 +
                n13 * n21 * n44 -
                n11 * n23 * n44) *
            detInv;
        te[10] =
            (n12 * n24 * n41 -
                n14 * n22 * n41 +
                n14 * n21 * n42 -
                n11 * n24 * n42 -
                n12 * n21 * n44 +
                n11 * n22 * n44) *
            detInv;
        te[11] =
            (n13 * n22 * n41 -
                n12 * n23 * n41 -
                n13 * n21 * n42 +
                n11 * n23 * n42 +
                n12 * n21 * n43 -
                n11 * n22 * n43) *
            detInv;

        te[12] = t14 * detInv;
        te[13] =
            (n13 * n24 * n31 -
                n14 * n23 * n31 +
                n14 * n21 * n33 -
                n11 * n24 * n33 -
                n13 * n21 * n34 +
                n11 * n23 * n34) *
            detInv;
        te[14] =
            (n14 * n22 * n31 -
                n12 * n24 * n31 -
                n14 * n21 * n32 +
                n11 * n24 * n32 +
                n12 * n21 * n34 -
                n11 * n22 * n34) *
            detInv;
        te[15] =
            (n12 * n23 * n31 -
                n13 * n22 * n31 +
                n13 * n21 * n32 -
                n11 * n23 * n32 -
                n12 * n21 * n33 +
                n11 * n22 * n33) *
            detInv;

        return this;
    }
}
