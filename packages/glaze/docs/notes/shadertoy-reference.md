# Shadertoy reference

## Default uniforms

```glsl
uniform vec3 iResolution;          // viewport resolution (in pixels)
uniform float iTime;               // shader playback time (in seconds)
uniform float iTimeDelta;          // render time (in seconds)
uniform float iFrameRate;          // shader frame rate (in frames per second)
uniform int iFrame;                // shader playback frame
uniform float iChannelTime[4];     // channel playback time (in seconds)
uniform vec3 iChannelResolution[4];// channel resolution (in pixels)
uniform vec4 iMouse;               // mouse pixel coords. xy: current (if MLB down), zw: click
uniform samplerXX iChannel0..3;    // input channel. XX = 2D/Cube
uniform vec4 iDate;                // (year, month, day, time in seconds)
uniform float iSampleRate;         // sound sample rate (i.e., 44100)
```

## Default shader

```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
    // Normalized pixel coordinates (from 0 to 1)
    vec2 uv = fragCoord / iResolution.xy;

    // Time varying pixel color
    vec3 col = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0, 2, 4));

    // Output to screen
    fragColor = vec4(col, 1.0);
}
```

## Notes from the Shadertoy docs

Image shaders implement `mainImage()` to generate procedural images by computing a color for each
pixel. The host calls this function once per pixel and provides the inputs.

```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord);
```

`fragCoord` contains the pixel coordinates, in pixel units, ranging from `0.5` to
`resolution - 0.5`. The resolution is passed through `iResolution`.

The resulting color is returned in `fragColor`. The client ignores the last component.

A shader can receive several kinds of information that stay constant during a frame through the
uniforms listed above. `iFrameRate` is averaged over about half a second and stays at 60 until its
first completed window; it is not equal to `1.0 / iTimeDelta`.

## Current glaze scope

The adapter implements a single source-image pass, optionally followed by chained post-processing
passes that read the previous result through `u_source`. It writes `iResolution`, `iTime`,
`iTimeDelta`, `iFrameRate`, `iFrame` and `iDate`. `iMouse`, channels, buffers A–D and `Common` are
not implemented yet.
