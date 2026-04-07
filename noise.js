const simplex = new SimplexNoise();

function smoothstep(min, max, value) {
    const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
    return x * x * (3 - 2 * x);
}

function fbm(x, y, z, octaves, scale) {
    let value = 0, amplitude = 1, frequency = scale, maxVal = 0;
    for (let i = 0; i < octaves; i++) {
        value    += simplex.noise3D(x*frequency, y*frequency, z*frequency) * amplitude;
        maxVal   += amplitude;
        amplitude *= 0.5;
        frequency *= 2;
    }
    return value / maxVal;
}

function ridgedNoise(x, y, z, octaves, scale) {
    let value = 0, amplitude = 1, frequency = scale, weight = 1;
    for (let i = 0; i < octaves; i++) {
        let n     = 1 - Math.abs(simplex.noise3D(x*frequency, y*frequency, z*frequency));
        n         = Math.pow(n, 1.2) * weight;
        weight    = Math.max(0, Math.min(1, n * 2));
        value    += n * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
    }
    return value;
}