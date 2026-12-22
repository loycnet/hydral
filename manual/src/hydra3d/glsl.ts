/** Hashes and noise for the shaders that bake textures; `period` makes the noise tile. */
export const noiseGlsl = /* glsl */`
float hash1(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u);
    uint n = (q.x ^ q.y) * 1597334673u;
    n ^= n >> 15;
    return float(n * 2246822519u) / 4294967295.0;
}
vec2 hash2(vec2 p) { return vec2(hash1(p), hash1(p + 113.0)); }
float tileNoise(vec2 p, vec2 period) {
    vec2 i = floor(p), f = p - i;
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define corner(o) hash1(mod(i + o, period))
    return mix(mix(corner(vec2(0)), corner(vec2(1, 0)), f.x), mix(corner(vec2(0, 1)), corner(vec2(1)), f.x), f.y);
}
float tileFbm(vec2 p, vec2 period, int octaves) {
    float sum = 0.0, a = 0.5;
    for (int i = 0; i < octaves; i++) {
        sum += a * tileNoise(p + float(i) * 19.0, period);
        p *= 2.0;
        period *= 2.0;
        a *= 0.5;
    }
    return sum;
}
/** Broken stone: each cell is a flat face with a slope of its own. */
float tileFacets(vec2 p, vec2 period, float slope) {
    vec2 i = floor(p), f = p - i, tilt = vec2(0);
    float d1 = 9.0, height = 0.0;
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(x, y), cell = mod(i + o, period), r = f - o - hash2(cell);
            float d = abs(r.x) + abs(r.y) * 0.8 + dot(r, r) * 0.4;
            if (d < d1) {
                d1 = d;
                tilt = hash2(cell + 57.0) - 0.5;
                height = hash1(cell + 91.0) - 0.5 + dot(r, tilt) * slope;
            }
        }
    return height;
}
/** Distance to the nearest cell's border, distance to its center, and its random number. */
vec3 tileCells(vec2 p, vec2 period, float jitter) {
    vec2 i = floor(p), f = p - i, nearest = vec2(0), toNearest = vec2(9);
    float d1 = 9.0;
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(x, y), r = o + 0.5 + (hash2(mod(i + o, period)) - 0.5) * jitter - f;
            float d = dot(r, r);
            if (d < d1) {
                d1 = d;
                nearest = o;
                toNearest = r;
            }
        }
    float border = 9.0;
    for (int y = -2; y <= 2; y++)
        for (int x = -2; x <= 2; x++) {
            vec2 o = nearest + vec2(x, y), r = o + 0.5 + (hash2(mod(i + o, period)) - 0.5) * jitter - f;
            vec2 apart = r - toNearest;
            if (dot(apart, apart) > 1e-5)
                border = min(border, dot(0.5 * (toNearest + r), normalize(apart)));
        }
    return vec3(border, sqrt(d1), hash1(mod(i + nearest, period) + 41.0));
}
`;

/** Fog that is thicker near the ground and glows around the light behind the hydra. */
export const fogGlsl = /* glsl */`
uniform vec3 uFogColor;
uniform vec3 uFogGlow;
uniform vec4 uFogShape; // density, height falloff, ground density, start
uniform vec3 uGlowDirection;
vec3 applyFog(vec3 color, vec3 world) {
    vec3 ray = world - cameraPosition;
    float far = length(ray), low = exp(-max(world.y + 0.4, 0.0) * uFogShape.y);
    float amount = 1.0 - exp(-max(far - uFogShape.w, 0.0) * (uFogShape.x + uFogShape.z * low));
    float glow = pow(max(dot(ray / max(far, 0.0001), uGlowDirection), 0.0), 6.0);
    return mix(color, uFogColor + uFogGlow * glow, amount);
}
`;
