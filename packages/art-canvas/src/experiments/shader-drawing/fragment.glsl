#version 300 es
precision highp float;

// builtin
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uViewCenter;
uniform float uViewZoom;

// custom
uniform float uRadius;
uniform float uAmbiant;
uniform float uSpecularPower;
uniform float uSpecularStrength;
uniform float uDeformAmount;
uniform float uDeformFreq;

out vec4 fragColor;

float sdCircle(vec2 p, float r)
{
    return length(p) - r;
}

void main()
{
    // La grille reste carrée et centrée : elle occupe [-1, 1] sur le plus petit côté de l'écran.
    // La view déplace et zoome la scène affichée (uViewCenter / uViewZoom).
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);

    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / halfScale;
    vec2 p = uViewCenter + uv / uViewZoom;

    p.x += sin(p.y * uDeformFreq + uTime * 0.8) * uDeformAmount;
    p.y += sin(p.x * uDeformFreq + uTime * 0.8) * uDeformAmount;

    float d = sdCircle(p, uRadius);
    vec3 color = vec3(0.015);

    if (d >= 0.0) {
        // Outside the circle set alpha channel to 0.5
        fragColor = vec4(color, 0.5);
    } else {
        float z = sqrt(max(uRadius * uRadius - dot(p, p), 0.0));

        z += sin(uDeformFreq + uTime * 0.8) * uDeformAmount;

        vec3 surfacePosition = vec3(p, z);
        vec3 surfaceNormal = normalize(surfacePosition);

        vec3 lightDirection = normalize(vec3(0.65, 0.5, 0.7));
        vec3 viewDirection = vec3(0.0, 0.0, 1.0);

        float diffuse = max(dot(surfaceNormal, lightDirection), 0.0);
        vec3 reflectDir = reflect(-lightDirection, surfaceNormal);
        float specular = pow(max(dot(viewDirection, reflectDir), 0.0), uSpecularPower);

        vec3 baseColor = vec3(0.22, 0.52, 1.0);
        color = baseColor * (uAmbiant + (1.0 - uAmbiant) * diffuse);
        color += vec3(1.0) * specular * uSpecularStrength;

        fragColor = vec4(color, 1.0);
    }
}
