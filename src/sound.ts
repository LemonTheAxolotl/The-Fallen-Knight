// Everything is synthesized locally. One shared noise buffer feeds the rain,
// cloth, stone and air sounds. Tuned partials give each piece of metal its voice.
export class Sound {
  private context?: AudioContext
  private noise?: AudioBuffer
  private volume = 0.72
  private master?: GainNode
  private input?: GainNode
  private output?: GainNode
  private voices = new Set<AudioScheduledSourceNode>()
  private windup = new Set<AudioScheduledSourceNode>()

  // Called from a user gesture. Repeated starts must not layer rain loops.
  start(): void {
    if (typeof AudioContext === 'undefined') return
    if (!this.context) {
      let ctx: AudioContext
      try { ctx = new AudioContext({ latencyHint: 'interactive' }) }
      catch { return } // A disabled audio device should never block play.
      this.context = ctx
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.master = ctx.createGain()
      this.master.gain.value = this.volume
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 7
      limiter.ratio.value = 10
      limiter.attack.value = 0.002
      limiter.release.value = 0.14
      this.master.connect(limiter).connect(ctx.destination)
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    if (!this.input) this.courtyard()
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value))
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.012)
    }
  }

  pause(): void {
    if (!this.output || !this.context) return
    const t = this.context.currentTime
    this.output.gain.cancelScheduledValues(t)
    this.output.gain.setValueAtTime(this.output.gain.value, t)
    this.output.gain.linearRampToValueAtTime(0, t + 0.015)
    for (const voice of this.voices) voice.stop(t + 0.016)
    this.voices.clear()
    this.windup.clear()
    this.input = this.output = undefined
  }

  reset(): void {
    if (!this.input) return
    this.pause()
    this.courtyard()
  }

  private track(source: AudioScheduledSourceNode): void {
    this.voices.add(source)
    source.onended = () => {
      source.disconnect()
      this.voices.delete(source)
      this.windup.delete(source)
    }
  }

  private courtyard(): void {
    const ctx = this.context!
    const out = this.output = ctx.createGain()
    out.gain.value = 0
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.04)
    out.connect(this.master!)
    const input = this.input = ctx.createGain()
    input.connect(out)

    // Short reflections from the stone walls, with no feedback to survive a retry.
    const stone = ctx.createBiquadFilter()
    stone.frequency.value = 3200
    input.connect(stone)
    for (const [seconds, level, pan] of [[0.038, 0.21, -0.8], [0.069, 0.16, 0.75], [0.124, 0.075, -0.15]]) {
      const delay = ctx.createDelay(0.2)
      delay.delayTime.value = seconds
      const reflected = ctx.createGain()
      reflected.gain.value = level
      const side = ctx.createStereoPanner()
      side.pan.value = pan
      stone.connect(delay).connect(reflected).connect(side).connect(out)
    }

    // Low wind and two quieter bands of diffuse rain.
    for (const [hz, level, pan] of [[145, 0.17, 0], [2200, 0.033, -0.9], [3050, 0.028, 0.9]]) {
      const rain = ctx.createBufferSource()
      rain.buffer = this.noise!
      rain.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = hz
      const mix = ctx.createGain()
      mix.gain.value = level
      const side = ctx.createStereoPanner()
      side.pan.value = pan
      rain.connect(band).connect(mix).connect(side).connect(out)
      this.track(rain)
      rain.start(0, Math.random() * 4)
    }
  }

  private envelope(t: number, level: number, duration: number, attack: number): GainNode {
    const gain = this.context!.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    gain.connect(this.input!)
    return gain
  }

  private tone(hz: number, level: number, duration: number, delay = 0,
               endHz = hz, attack = 0.003, type: OscillatorType = 'sine'): void {
    const ctx = this.context!
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.72)
    osc.connect(this.envelope(t, level, duration, attack))
    this.track(osc)
    osc.start(t)
    osc.stop(t + duration + 0.005)
  }

  private noiseBand(hz: number, level: number, duration: number, delay = 0,
                    endHz = hz, attack = 0.003, q = 0.8): void {
    const ctx = this.context!
    const t = ctx.currentTime + delay
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = q
    band.frequency.setValueAtTime(hz, t)
    band.frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.78)
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    source.connect(band).connect(this.envelope(t, level, duration, attack))
    this.track(source)
    source.start(t, Math.random() * (5 - duration), duration)
  }

  private metal(hz: number, level: number, delay = 0, decay = 0.4): void {
    this.noiseBand(3900, level * 2, 0.09, delay)
    this.tone(hz, level, decay, delay)
    this.tone(hz * 1.52, level * 0.72, decay * 0.8, delay)
    this.tone(hz * 2.71, level * 0.38, decay * 0.56, delay)
  }

  private thump(level: number, delay = 0): void {
    this.tone(135, level, 0.32, delay, 39)
    this.noiseBand(450, level * 2, 0.26, delay, 120)
    this.noiseBand(1900, level, 0.095, delay)
  }

  private toll(hz: number): void {
    this.noiseBand(2450, 0.38, 0.12)
    // Hum, prime, minor third, fifth and a pair of beating bronze overtones.
    for (const [ratio, level, sustain] of [
      [0.5, 0.08, 3.7], [1, 0.15, 3.3], [1.2, 0.072, 2.6], [1.5, 0.053, 2.2],
      [2.003, 0.084, 2.7], [2.012, 0.062, 2.4], [2.76, 0.055, 1.4], [4.08, 0.043, 1],
    ]) this.tone(hz * ratio, level, sustain, 0, hz * ratio, 0.006)
  }

  play(cue: string): void {
    if (!this.input || !this.volume) return
    const pitch = 0.93 + Math.random() * 0.14
    switch (cue) {
      case 'restFire':
        this.noiseBand(204,.11,.93,0,129,.21,.7)
        this.noiseBand(614,.038,1.38,0,378,.48,.8)
        for(let i=0;i<3;i++)this.noiseBand(1700+Math.random()*2400,.027+Math.random()*.048,.043+Math.random()*.048,(i+Math.random())*.11,460,.002)
        break
      case 'plantSword':
        this.thump(.17);this.metal(764,.083,0,.67)
        this.noiseBand(2500,.14,.26,.012,350)
        break
      case 'restArmour':
        this.noiseBand(1150,.1,.34,0,340,.04)
        this.metal(624*pitch,.031,.06,.23);this.metal(981*pitch,.02,.13,.21)
        break
      case 'fist':
        this.noiseBand(930,.21,.24,.04,230,.05)
        break
      case 'drip':
        this.tone(619,.055,.21,0,1380)
        this.tone(900,.024,.29,.16,1520)
        this.noiseBand(3400,.032,.22)
        break
      case 'chain':
        for(let i=0;i<9;i++)this.metal(1220+Math.sin(i*13)*420,.026,i*.061,.25)
        break
      case 'watch':
        for(let i=0;i<5;i++){
          this.thump(.026,.48*i)
          this.metal(775,.011,.48*i+.03)
        }
        for(const [d,hz] of [[.1,113],[.32,147],[.81,115],[1,91]]){
          this.tone(hz,.026,.52,d,hz*.83,.085,'triangle')
          this.noiseBand(435,.06,.51,d,790,.09)
        }
        break
      case 'powder':
        this.tone(102,.51,3.2,0,26)
        this.noiseBand(138,.99,3.86,.03,52)
        this.noiseBand(2410,.67,1.35,0,325)
        for(let i=0;i<24;i++)this.thump(.031+.083*(1-i/24),.15+i*.083+Math.random()*.05)
        break
      case 'draw':
        this.noiseBand(480,.29,.72,0,5900,.26,2.5)
        this.metal(1370,.081,.28,1.57)
        break
      case 'strings':
      case 'strings2':
      case 'strings3': {
        const chord=cue==='strings'?[73.42,110,146.83,174.61,220]:cue==='strings2'?
          [58.27,87.31,146.83,174.61,233.08]:[65.41,98,130.81,196,261.63]
        for(const hz of chord){
          for(const detune of [.997,1.003])this.tone(hz*detune,.038,4.32,0,hz*detune,1.12,'triangle')
          this.tone(hz*2,.011,3.61,.24,hz*2,.82,'sawtooth')
        }
        for(let i=0;i<6;i++){
          const hz=chord[[0,2,3,4,2,1][i]]
          this.tone(hz*2,.069,1.41,i*.456,hz*2,.022,'triangle')
          if(i%3===0)this.thump(.113,i*.456)
        }
        break
      }
      case 'step':
      case 'bossStep': {
        const hard = cue !== 'step'
        this.thump(hard ? 0.14 : 0.057)
        this.noiseBand(2700 * pitch, hard ? 0.11 : 0.063, 0.21, 0.012, 850, 0.022)
        this.metal((hard ? 740 : 1440) * pitch, hard ? 0.027 : 0.014, 0.047, 0.17)
        break
      }
      case 'land':
        this.thump(.195)
        this.noiseBand(1120*pitch,.14,.23,0,215)
        this.metal(475*pitch,.047,.023,.24)
        this.metal(1050*pitch,.032,.072,.19)
        this.noiseBand(2640,.08,.14,.067,1080)
        break
      case 'roll':
        this.noiseBand(520, 0.35, 0.52, 0, 1450, 0.115)
        this.metal(1235, 0.044, 0.07, 0.21)
        this.thump(0.12, 0.245)
        this.noiseBand(1870, 0.22, 0.39, 0.23, 360, 0.055)
        this.metal(865, 0.042, 0.48, 0.21)
        break
      case 'jump':
        this.thump(0.08)
        this.noiseBand(340, 0.25, 0.39, 0.01, 1550, 0.05)
        break
      case 'light':
        this.noiseBand(2150, 0.41, 0.26, 0, 340, 0.044)
        this.tone(525, 0.043, 0.19, 0.025, 185, 0.035)
        break
      case 'heavy':
      case 'axe':
        this.noiseBand(1390, 0.58, 0.36, 0, 170, 0.078)
        this.noiseBand(430, 0.55, 0.37, 0, 60, 0.075)
        this.tone(cue === 'axe' ? 153 : 280, 0.12, 0.31, 0, 51, 0.078)
        break
      case 'ready':
        this.tone(575, 0.058, 0.23, 0, 1150, 0.037)
        this.tone(1175, 0.068, 0.43, 0.055)
        break
      case 'hit':
      case 'crush':
        this.thump(cue === 'crush' ? 0.34 : 0.22)
        this.metal((cue === 'crush' ? 385 : 670) * pitch, 0.108)
        if (cue === 'crush') this.noiseBand(120, 0.83, 0.65)
        break
      case 'block':
        this.thump(0.2)
        this.metal(295, 0.169, 0, 0.59)
        this.metal(990, 0.052, 0.03, 0.3)
        break
      case 'break':
        this.thump(0.3)
        this.tone(313, 0.19, 0.68, 0, 63, 0.005, 'triangle')
        for (let i = 0; i < 5; i++) this.metal(1150 - i * 170, 0.085, i * 0.059)
        break
      case 'raise':
        this.noiseBand(490, 0.26, 0.17, 0, 1740, 0.032)
        this.metal(866, 0.042, 0.048, 0.19)
        break
      case 'parry':
        this.thump(0.169)
        this.metal(1318, 0.173, 0, 1.14)
        this.metal(988, 0.068, 0.049, 0.87)
        this.noiseBand(4700, 0.25, 0.42, 0.01, 1400)
        break
      case 'perfect': this.toll(523.25); break
      case 'bell': this.toll(196); break
      case 'drink':
        this.metal(1720, 0.028, 0.03, 0.17)
        for (const [delay, hz] of [[0.19, 330], [0.33, 247], [0.485, 294]]) {
          this.tone(hz, 0.068, 0.135, delay, hz * 1.79, 0.02)
          this.noiseBand(1220, 0.098, 0.19, delay, 480, 0.024)
        }
        break
      case 'healed':
        this.tone(392, 0.052, 0.61, 0, 392, 0.037)
        this.tone(587, 0.056, 0.72, 0.072, 587, 0.048)
        break
      case 'hurt':
        this.thump(0.31)
        this.noiseBand(870, 0.43, 0.42, 0.021, 190)
        this.tone(181, 0.145, 0.37, 0.042, 73, 0.031, 'triangle')
        break
      case 'intro':
        this.noiseBand(80, 0.87, 1.84, 0, 190, 0.31)
        this.tone(51, 0.125, 2, 0, 49, 0.18, 'triangle')
        this.metal(138, 0.09, 0.31, 1.4)
        break
      case 'chop':
        this.metal(424, 0.074, 0, 0.72)
        this.noiseBand(290, 0.32, 0.74, 0, 1310, 0.2)
        this.tone(107, 0.089, 0.97, 0, 177, 0.39, 'triangle')
        break
      case 'sweep':
        this.metal(705, 0.081, 0, 0.35)
        this.noiseBand(1740, 0.27, 0.56, 0, 490, 0.12)
        this.noiseBand(390, 0.22, 0.51, 0.12, 920, 0.12)
        break
      case 'dash':
      case 'slam':
        // Unblockables share the same two low horn calls, independent of icons.
        for (const delay of [0, 0.235]) {
          this.tone(123, 0.182, 0.42, delay, 94, 0.033, 'triangle')
          this.tone(185, 0.066, 0.38, delay, 141, 0.03)
        }
        if (cue === 'dash') {
          this.thump(0.2)
          this.noiseBand(1100, 0.32, 0.62, 0.145, 250, 0.09)
        } else {
          this.metal(815, 0.084, 0.31, 0.87)
          this.noiseBand(155, 0.68, 1.21, 0, 630, 0.86)
        }
        break
      case 'ground':
        this.thump(0.35)
        this.metal(226, 0.112, 0.003, 0.74)
        this.noiseBand(190, 0.86, 0.93, 0.01, 61)
        this.noiseBand(2700, 0.17, 0.62, 0.072, 460)
        break
      case 'wrathStart':
        const previous = new Set(this.voices)
        this.metal(491, .067, 0, .64)
        this.tone(98, .105, 1.42, 0, 392, .77, 'triangle')
        this.noiseBand(330, .29, 1.44, 0, 2600, .97)
        for (const source of this.voices) if (!previous.has(source)) this.windup.add(source)
        break
      case 'wrathCancel':
        for (const source of this.windup) source.stop()
        this.windup.clear()
        break
      case 'wrathImpact':
        this.thump(.46)
        this.noiseBand(4200, .53, .19, 0, 490)
        this.metal(293, .17, .012, 1.37)
        this.tone(151, .23, 1.24, 0, 34, .014, 'triangle')
        this.noiseBand(259, .94, 1.65, .026, 48, .07)
        for (const delay of [.08, .14, .27, .36]) this.noiseBand(1350, .22, .21, delay, 210)
        break
      case 'wave':
        this.thump(0.28)
        this.noiseBand(185, 0.82, 1.16, 0, 620, 0.14)
        this.tone(104, 0.161, 1.16, 0, 38, 0.16)
        break
      case 'shed':
        this.metal(539, 0.092, 0, 0.43)
        this.noiseBand(260, 0.29, 0.86, 0.03, 2170, 0.42)
        break
      case 'plate':
        this.metal(963, 0.121, 0, 0.58)
        this.thump(0.23, 0.57)
        this.metal(320, 0.162, 0.57, 0.81)
        this.metal(438, 0.085, 0.74, 0.32)
        break
      case 'victory':
        for (const [hz, delay] of [[130.81, 0], [196, 0.24], [329.63, 0.49], [523.25, 0.75]]) {
          this.tone(hz, 0.105, 3.5, delay, hz, 0.12, 'triangle')
          this.tone(hz * 2.002, 0.036, 2.4, delay, hz * 2, 0.026)
        }
        break
      case 'gate':
        this.thump(0.23)
        this.noiseBand(74, 1.1, 2.88, 0, 119, 0.81, 1.15)
        this.noiseBand(320, 0.29, 2.58, 0, 189, 1.26)
        for (let i = 0; i < 9; i++) this.metal(381 + i % 3 * 56, 0.046, 0.15 + i * 0.2, 0.28)
        this.thump(0.22, 2.1)
        break
      case 'defeat':
        this.tone(155, 0.135, 2.8, 0, 82, 0.22, 'triangle')
        this.tone(232, 0.079, 2.6, 0.04, 121, 0.2)
        this.noiseBand(120, 0.68, 1.92, 0, 64, 0.08)
        break
      case 'click': this.metal(790, 0.043, 0, 0.14); break
    }
  }
}
