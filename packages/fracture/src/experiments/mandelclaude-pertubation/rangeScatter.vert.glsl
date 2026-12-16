#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uField;
flat out float count;

void main() {
    ivec2 size = textureSize(uField, 0);
    ivec2 pixel = ivec2(gl_VertexID % size.x, gl_VertexID / size.x);
    count = texelFetch(uField, pixel, 0).r;
    gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
    gl_PointSize = 1.0;
}
