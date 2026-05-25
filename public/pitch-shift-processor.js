// Real-time pitch shifter using overlap-add granular synthesis.
// Two grains read from a circular buffer at the target pitch ratio, with
// sin² windowing that crossfades smoothly (constant power).
//
// Live mic + Web Audio API. Pure JS, no library. Quality: good enough for
// "deep voice" / "helium" effects. Latency ≈ half a grain (~23ms @44.1kHz).

class PitchShiftProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [{
            name: 'pitchRatio',
            defaultValue: 1.0,
            minValue: 0.25,
            maxValue: 4.0,
            automationRate: 'k-rate'
        }];
    }

    constructor() {
        super();
        this.BUFFER_SIZE = 16384;
        this.GRAIN_SIZE = 2048;
        this.buffer = new Float32Array(this.BUFFER_SIZE);
        this.writeIndex = 0;
        this.phase = 0; // 0..GRAIN_SIZE, advances by 1 per output sample
        this.readPos1 = 0;
        this.readPos2 = this.GRAIN_SIZE / 2;
        this.initialized = false;
    }

    process(inputs, outputs, parameters) {
        const input = inputs[0];
        const output = outputs[0];
        if (!output || !output[0]) return true;
        const outCh = output[0];

        // If no input, output silence and keep alive
        if (!input || !input[0]) {
            outCh.fill(0);
            return true;
        }
        const inCh = input[0];
        const ratio = parameters.pitchRatio.length > 1 ? parameters.pitchRatio[0] : parameters.pitchRatio[0];
        const BS = this.BUFFER_SIZE;
        const GS = this.GRAIN_SIZE;
        const HG = GS / 2;

        // Seed read pointers on first call so they trail the write pointer
        if (!this.initialized) {
            this.readPos1 = (this.writeIndex - GS + BS) % BS;
            this.readPos2 = (this.writeIndex - HG + BS) % BS;
            this.initialized = true;
        }

        for (let i = 0; i < inCh.length; i++) {
            // Write incoming sample
            this.buffer[this.writeIndex] = inCh[i];
            this.writeIndex = (this.writeIndex + 1) % BS;

            // Linear-interpolated reads from the circular buffer
            const r1 = this.readPos1;
            const r1i = Math.floor(r1) % BS;
            const r1f = r1 - Math.floor(r1);
            const r1n = (r1i + 1) % BS;
            const s1 = this.buffer[r1i] * (1 - r1f) + this.buffer[r1n] * r1f;

            const r2 = this.readPos2;
            const r2i = Math.floor(r2) % BS;
            const r2f = r2 - Math.floor(r2);
            const r2n = (r2i + 1) % BS;
            const s2 = this.buffer[r2i] * (1 - r2f) + this.buffer[r2n] * r2f;

            // Crossfade windows — sin² gives constant power overlap
            const p1 = this.phase / GS;
            const p2 = ((this.phase + HG) % GS) / GS;
            const w1 = Math.sin(Math.PI * p1);
            const w2 = Math.sin(Math.PI * p2);

            outCh[i] = s1 * w1 * w1 + s2 * w2 * w2;

            // Advance: write at 1, reads at ratio
            this.readPos1 = (this.readPos1 + ratio) % BS;
            this.readPos2 = (this.readPos2 + ratio) % BS;
            this.phase++;

            // Reset each read pointer when its window completes — keeps grains
            // anchored near the write pointer so we don't drift.
            if (this.phase >= GS) {
                this.phase = 0;
                this.readPos1 = (this.writeIndex - GS + BS) % BS;
            }
            if (this.phase === HG) {
                this.readPos2 = (this.writeIndex - GS + BS) % BS;
            }
        }
        return true;
    }
}

registerProcessor('pitch-shift', PitchShiftProcessor);
