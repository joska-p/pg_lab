#version 300 es
precision highp float;

// Identity for the component-wise MIN reduction. The second channel stores -max,
// so both extrema can be reduced by the same blend equation.
out vec4 fragColor;

void main() {
    fragColor = vec4(3.402823466e38, 3.402823466e38, 0.0, 1.0);
}
