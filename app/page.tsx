'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { FaMicrophone, FaMicrophoneSlash, FaEnvelope, FaCircle, FaStop, FaVolumeUp, FaTrash } from 'react-icons/fa'

// ===== Constants =====
const AGENT_ID = '698efdfe40511e94b7dafbc3'
const SESSION_START_URL = 'https://voice-sip.studio.lyzr.ai/session/start'

// ===== Theme =====
const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '20 30% 4%',
  '--foreground': '35 20% 90%',
  '--card': '20 25% 7%',
  '--card-foreground': '35 20% 90%',
  '--primary': '35 20% 90%',
  '--primary-foreground': '20 30% 8%',
  '--secondary': '20 20% 12%',
  '--secondary-foreground': '35 20% 90%',
  '--accent': '36 60% 31%',
  '--accent-foreground': '35 20% 95%',
  '--muted': '20 18% 15%',
  '--muted-foreground': '35 15% 55%',
  '--border': '20 18% 16%',
  '--input': '20 20% 20%',
  '--ring': '36 60% 31%',
  '--destructive': '0 63% 31%',
  '--destructive-foreground': '35 20% 95%',
  '--radius': '0.5rem',
}

// ===== Types =====
type VoiceState = 'idle' | 'connecting' | 'listening' | 'processing' | 'speaking'

interface TranscriptEntry {
  id: string
  role: 'user' | 'agent'
  text: string
  timestamp: number
}

// ===== Sample Data =====
const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { id: 's1', role: 'user', text: 'What are my unread emails?', timestamp: Date.now() - 30000 },
  { id: 's2', role: 'agent', text: 'You have 5 unread emails. The most recent is from Sarah at marketing about the Q4 campaign launch scheduled for next Monday. There\'s also one from the engineering team regarding the deployment pipeline update, and three newsletters from industry publications.', timestamp: Date.now() - 25000 },
  { id: 's3', role: 'user', text: 'Any important emails today?', timestamp: Date.now() - 15000 },
  { id: 's4', role: 'agent', text: 'Yes, there are two important emails today. First, your manager sent a meeting invite for a project review tomorrow at 2 PM. Second, the finance department needs your expense report approval by end of day. I\'d recommend addressing the expense report first since it has a tighter deadline.', timestamp: Date.now() - 10000 },
]

const QUICK_PROMPTS = [
  'What are my unread emails?',
  'Any important emails today?',
  'Summarize my inbox',
  'Do I have any meeting invites?',
]

// ===== Helper: Generate unique ID =====
function generateId(): string {
  return Math.random().toString(36).substring(2, 15)
}

// ===== Waveform Visualizer =====
function WaveformVisualizer({ active, variant }: { active: boolean; variant: 'listening' | 'speaking' }) {
  const barCount = 24
  const bars = Array.from({ length: barCount })

  return (
    <div className="flex items-center justify-center gap-[2px] h-10">
      {bars.map((_, i) => {
        const delay = `${(i * 0.05).toFixed(2)}s`
        const baseColor = variant === 'listening' ? 'hsl(36 60% 31%)' : 'hsl(35 20% 90%)'
        return (
          <div
            key={i}
            className={`w-[3px] rounded-full transition-all duration-150 ${active ? 'animate-pulse' : ''}`}
            style={{
              height: active ? `${12 + Math.sin(i * 0.7) * 14 + 10}px` : '4px',
              backgroundColor: active ? baseColor : 'hsl(20 18% 15%)',
              animationDelay: delay,
              opacity: active ? 0.6 + Math.sin(i * 0.5) * 0.4 : 0.3,
            }}
          />
        )
      })}
    </div>
  )
}

// ===== Transcript Bubble =====
function TranscriptBubble({ entry }: { entry: TranscriptEntry }) {
  const isUser = entry.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${isUser ? 'rounded-br-sm' : 'rounded-bl-sm'}`}
        style={{
          backgroundColor: isUser ? 'hsl(36 60% 31%)' : 'hsl(20 25% 7%)',
          color: isUser ? 'hsl(35 20% 95%)' : 'hsl(35 20% 90%)',
          border: isUser ? 'none' : '1px solid hsl(20 18% 16%)',
        }}
      >
        <div className="flex items-center gap-2 mb-1">
          {!isUser && <FaVolumeUp className="w-3 h-3 opacity-60" />}
          <span className="text-[10px] uppercase tracking-widest opacity-50 font-sans">
            {isUser ? 'You' : 'Assistant'}
          </span>
        </div>
        <p className="text-sm leading-relaxed font-sans" style={{ letterSpacing: '0.01em', lineHeight: '1.65' }}>
          {entry.text}
        </p>
      </div>
    </div>
  )
}

// ===== Agent Info =====
function AgentInfoSection({ voiceState }: { voiceState: VoiceState }) {
  const isActive = voiceState !== 'idle'

  return (
    <Card className="border-border bg-card">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'hsl(36 60% 31% / 0.2)' }}>
              <FaEnvelope className="w-4 h-4" style={{ color: 'hsl(36 60% 31%)' }} />
            </div>
            <div>
              <p className="text-xs font-sans text-foreground font-medium">Gmail Voice Assistant</p>
              <p className="text-[10px] font-sans text-muted-foreground">Voice Agent -- WebSocket Audio</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FaCircle className={`w-2 h-2 ${isActive ? 'text-green-500' : 'text-muted-foreground'}`} />
            <span className="text-[10px] font-sans text-muted-foreground">
              {isActive ? 'Active' : 'Standby'}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ===== Main Page =====
export default function Page() {
  // State
  const [voiceState, setVoiceState] = useState<VoiceState>('idle')
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [showSampleData, setShowSampleData] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusText, setStatusText] = useState('Tap to speak')

  // Refs
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const silentGainRef = useRef<GainNode | null>(null)
  const nextPlayTimeRef = useRef<number>(0)
  const sampleRateRef = useRef<number>(24000)
  const isMutedRef = useRef<boolean>(false)
  const transcriptEndRef = useRef<HTMLDivElement>(null)
  const playbackAudioContextRef = useRef<AudioContext | null>(null)
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([])

  // Keep mute ref in sync
  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  // Auto-scroll transcript
  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [transcript, showSampleData])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSession()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Displayed transcript
  const displayedTranscript = showSampleData ? SAMPLE_TRANSCRIPT : transcript

  // ===== Add transcript entry =====
  const addTranscriptEntry = useCallback((role: 'user' | 'agent', text: string) => {
    if (!text || !text.trim()) return
    setTranscript(prev => {
      // If the last entry is from the same role, append text (streaming)
      if (prev.length > 0 && prev[prev.length - 1].role === role) {
        const updated = [...prev]
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          text: updated[updated.length - 1].text + ' ' + text.trim(),
        }
        return updated
      }
      return [...prev, {
        id: generateId(),
        role,
        text: text.trim(),
        timestamp: Date.now(),
      }]
    })
  }, [])

  // ===== Play audio chunk =====
  const playAudioChunk = useCallback((base64Audio: string) => {
    const ctx = playbackAudioContextRef.current
    if (!ctx) return

    try {
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const int16 = new Int16Array(bytes.buffer)

      const float32 = new Float32Array(int16.length)
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768
      }

      if (float32.length === 0) return

      const buffer = ctx.createBuffer(1, float32.length, sampleRateRef.current)
      buffer.getChannelData(0).set(float32)

      const sourceNode = ctx.createBufferSource()
      sourceNode.buffer = buffer
      sourceNode.connect(ctx.destination)

      const now = ctx.currentTime
      const startTime = Math.max(now, nextPlayTimeRef.current)
      sourceNode.start(startTime)
      nextPlayTimeRef.current = startTime + buffer.duration

      activeSourcesRef.current.push(sourceNode)
      sourceNode.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter(s => s !== sourceNode)
      }
    } catch (err) {
      console.error('Error playing audio chunk:', err)
    }
  }, [])

  // ===== Start microphone capture =====
  const startMicCapture = useCallback((ws: WebSocket, sampleRate: number) => {
    navigator.mediaDevices.getUserMedia({ audio: { sampleRate, echoCancellation: true, noiseSuppression: true } })
      .then(stream => {
        micStreamRef.current = stream

        const audioCtx = new AudioContext({ sampleRate })
        audioContextRef.current = audioCtx

        const source = audioCtx.createMediaStreamSource(stream)
        sourceNodeRef.current = source

        const processor = audioCtx.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        // CRITICAL: Connect to a silent gain node, NOT destination
        const silentGain = audioCtx.createGain()
        silentGain.gain.value = 0
        silentGain.connect(audioCtx.destination)
        silentGainRef.current = silentGain

        source.connect(processor)
        processor.connect(silentGain)

        processor.onaudioprocess = (e) => {
          if (isMutedRef.current) return
          if (ws.readyState !== WebSocket.OPEN) return

          const float32Data = e.inputBuffer.getChannelData(0)
          const int16Data = new Int16Array(float32Data.length)
          for (let i = 0; i < float32Data.length; i++) {
            int16Data[i] = Math.max(-32768, Math.min(32767, Math.floor(float32Data[i] * 32768)))
          }

          const byteArray = new Uint8Array(int16Data.buffer)
          let binary = ''
          for (let i = 0; i < byteArray.length; i++) {
            binary += String.fromCharCode(byteArray[i])
          }
          const base64 = btoa(binary)

          ws.send(JSON.stringify({
            type: 'audio',
            audio: base64,
            sampleRate: sampleRate,
          }))
        }

        setVoiceState('listening')
        setStatusText('Listening...')
      })
      .catch(err => {
        console.error('Microphone access error:', err)
        setErrorMessage('Microphone access denied. Please allow microphone permissions and try again.')
        setVoiceState('idle')
        setStatusText('Tap to speak')
      })
  }, [])

  // ===== Start voice session =====
  const startSession = useCallback(async () => {
    setErrorMessage(null)
    setVoiceState('connecting')
    setStatusText('Connecting...')

    try {
      const res = await fetch(SESSION_START_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error(`Session start failed: ${res.status}`)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL returned from session start')
      }

      // Create playback audio context
      playbackAudioContextRef.current = new AudioContext({ sampleRate })
      nextPlayTimeRef.current = 0

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        startMicCapture(ws, sampleRate)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          switch (msg.type) {
            case 'audio':
              if (msg.audio) {
                playAudioChunk(msg.audio)
                setVoiceState('speaking')
                setStatusText('Speaking...')
              }
              break

            case 'transcript':
              if (msg.text) {
                const role = msg.role === 'user' ? 'user' as const : 'agent' as const
                addTranscriptEntry(role, msg.text)
              }
              break

            case 'thinking':
              setVoiceState('processing')
              setStatusText('Processing...')
              break

            case 'clear':
              setVoiceState('listening')
              setStatusText('Listening...')
              break

            case 'error':
              console.error('Voice error:', msg.message)
              setErrorMessage(msg.message || 'An error occurred during the voice session')
              setVoiceState('listening')
              setStatusText('Listening...')
              break

            default:
              break
          }
        } catch (err) {
          console.error('Error parsing WebSocket message:', err)
        }
      }

      ws.onerror = () => {
        setErrorMessage('WebSocket connection error. Please try again.')
        stopSession()
      }

      ws.onclose = () => {
        if (voiceState !== 'idle') {
          setVoiceState('idle')
          setStatusText('Tap to speak')
        }
      }

    } catch (err) {
      console.error('Session start error:', err)
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start voice session')
      setVoiceState('idle')
      setStatusText('Tap to speak')
    }
  }, [addTranscriptEntry, playAudioChunk, startMicCapture, voiceState])

  // ===== Stop session =====
  const stopSession = useCallback(() => {
    // Close WebSocket
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }

    // Stop mic stream
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop())
      micStreamRef.current = null
    }

    // Disconnect processor
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }

    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }

    if (silentGainRef.current) {
      silentGainRef.current.disconnect()
      silentGainRef.current = null
    }

    // Close audio contexts
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }

    if (playbackAudioContextRef.current) {
      playbackAudioContextRef.current.close().catch(() => {})
      playbackAudioContextRef.current = null
    }

    // Stop active sources
    activeSourcesRef.current.forEach(s => {
      try { s.stop() } catch (e) { void e }
    })
    activeSourcesRef.current = []

    nextPlayTimeRef.current = 0

    setVoiceState('idle')
    setStatusText('Tap to speak')
  }, [])

  // ===== Toggle voice =====
  const toggleVoice = useCallback(() => {
    if (voiceState === 'idle') {
      startSession()
    } else {
      stopSession()
    }
  }, [voiceState, startSession, stopSession])

  // ===== Clear transcript =====
  const clearTranscript = useCallback(() => {
    setTranscript([])
  }, [])

  // ===== Mic button appearance =====
  const getMicButtonStyles = (): { bgColor: string; iconColor: string; ringColor: string } => {
    switch (voiceState) {
      case 'connecting':
        return { bgColor: 'hsl(36 60% 31% / 0.4)', iconColor: 'hsl(35 20% 90%)', ringColor: 'hsl(36 60% 31% / 0.3)' }
      case 'listening':
        return { bgColor: 'hsl(36 60% 31%)', iconColor: 'hsl(20 30% 4%)', ringColor: 'hsl(36 60% 31% / 0.4)' }
      case 'processing':
        return { bgColor: 'hsl(36 60% 31% / 0.6)', iconColor: 'hsl(35 20% 90%)', ringColor: 'hsl(36 60% 31% / 0.2)' }
      case 'speaking':
        return { bgColor: 'hsl(20 25% 7%)', iconColor: 'hsl(36 60% 31%)', ringColor: 'hsl(36 60% 31% / 0.3)' }
      default:
        return { bgColor: 'hsl(20 20% 12%)', iconColor: 'hsl(35 20% 90%)', ringColor: 'transparent' }
    }
  }

  const micStyles = getMicButtonStyles()
  const isSessionActive = voiceState !== 'idle'

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans" data-theme="heritage-dark">
      <div className="max-w-lg mx-auto min-h-screen flex flex-col" style={{ letterSpacing: '0.01em' }}>

        {/* ===== Header ===== */}
        <header className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'hsl(36 60% 31% / 0.15)', border: '1px solid hsl(36 60% 31% / 0.25)' }}>
              <FaEnvelope className="w-5 h-5" style={{ color: 'hsl(36 60% 31%)' }} />
            </div>
            <div>
              <h1 className="text-lg font-serif font-semibold text-foreground tracking-tight">Gmail Voice Assistant</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <FaCircle className="w-[6px] h-[6px] text-green-500" />
                <span className="text-[10px] text-muted-foreground font-sans">Gmail Connected</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground font-sans">Sample Data</span>
            <Switch
              checked={showSampleData}
              onCheckedChange={setShowSampleData}
            />
          </div>
        </header>

        {/* ===== Error Banner ===== */}
        {errorMessage && (
          <div className="mx-6 mb-3 px-4 py-3 rounded-lg text-sm font-sans" style={{ backgroundColor: 'hsl(0 63% 31% / 0.15)', border: '1px solid hsl(0 63% 31% / 0.3)', color: 'hsl(0 63% 60%)' }}>
            {errorMessage}
            <button
              onClick={() => setErrorMessage(null)}
              className="ml-2 underline text-xs opacity-70 hover:opacity-100"
            >
              dismiss
            </button>
          </div>
        )}

        {/* ===== Transcript Area ===== */}
        <div className="flex-1 px-6 overflow-hidden">
          <ScrollArea className="h-full" style={{ height: 'calc(100vh - 440px)', minHeight: '200px' }}>
            <div className="py-4">
              {displayedTranscript.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: 'hsl(20 20% 12%)' }}>
                    <FaEnvelope className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground font-sans mb-1">No conversation yet</p>
                  <p className="text-xs text-muted-foreground opacity-60 font-sans max-w-[260px]">
                    Tap the microphone to start a voice conversation about your Gmail inbox
                  </p>
                </div>
              ) : (
                displayedTranscript.map((entry) => (
                  <TranscriptBubble key={entry.id} entry={entry} />
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </ScrollArea>
        </div>

        {/* ===== Voice Control Area ===== */}
        <div className="px-6 pb-2">
          {/* Waveform */}
          <div className="mb-3">
            <WaveformVisualizer
              active={voiceState === 'listening' || voiceState === 'speaking'}
              variant={voiceState === 'speaking' ? 'speaking' : 'listening'}
            />
          </div>

          {/* Microphone Button */}
          <div className="flex flex-col items-center mb-4">
            <div className="relative">
              {/* Pulse rings when active */}
              {isSessionActive && voiceState === 'listening' && (
                <>
                  <div
                    className="absolute inset-0 rounded-full animate-ping"
                    style={{
                      backgroundColor: micStyles.ringColor,
                      width: '80px',
                      height: '80px',
                      animationDuration: '2s',
                    }}
                  />
                  <div
                    className="absolute rounded-full animate-pulse"
                    style={{
                      backgroundColor: micStyles.ringColor,
                      width: '96px',
                      height: '96px',
                      top: '-8px',
                      left: '-8px',
                      animationDuration: '1.5s',
                    }}
                  />
                </>
              )}

              <button
                onClick={toggleVoice}
                className="relative z-10 w-[80px] h-[80px] rounded-full flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 focus:outline-none"
                style={{
                  backgroundColor: micStyles.bgColor,
                  border: `2px solid ${isSessionActive ? 'hsl(36 60% 31%)' : 'hsl(20 18% 16%)'}`,
                  boxShadow: isSessionActive ? '0 0 30px hsl(36 60% 31% / 0.2)' : 'none',
                }}
                aria-label={isSessionActive ? 'Stop voice session' : 'Start voice session'}
              >
                {voiceState === 'connecting' ? (
                  <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'hsl(35 20% 90%)', borderTopColor: 'transparent' }} />
                ) : isSessionActive ? (
                  isMuted ? (
                    <FaMicrophoneSlash className="w-7 h-7" style={{ color: micStyles.iconColor }} />
                  ) : voiceState === 'speaking' ? (
                    <FaVolumeUp className="w-7 h-7" style={{ color: micStyles.iconColor }} />
                  ) : (
                    <FaStop className="w-6 h-6" style={{ color: micStyles.iconColor }} />
                  )
                ) : (
                  <FaMicrophone className="w-7 h-7" style={{ color: micStyles.iconColor }} />
                )}
              </button>
            </div>

            {/* Status Text */}
            <p className="mt-3 text-sm text-muted-foreground font-sans">
              {voiceState === 'connecting' ? 'Connecting...' : statusText}
            </p>

            {/* Mute & End buttons when session is active */}
            {isSessionActive && voiceState !== 'connecting' && (
              <div className="flex items-center gap-4 mt-3">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans transition-all duration-200 hover:opacity-80"
                  style={{
                    backgroundColor: isMuted ? 'hsl(0 63% 31% / 0.2)' : 'hsl(20 20% 12%)',
                    color: isMuted ? 'hsl(0 63% 50%)' : 'hsl(35 15% 55%)',
                    border: `1px solid ${isMuted ? 'hsl(0 63% 31% / 0.3)' : 'hsl(20 18% 16%)'}`,
                  }}
                >
                  {isMuted ? <FaMicrophoneSlash className="w-3 h-3" /> : <FaMicrophone className="w-3 h-3" />}
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  onClick={stopSession}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans transition-all duration-200 hover:opacity-80"
                  style={{
                    backgroundColor: 'hsl(0 63% 31% / 0.15)',
                    color: 'hsl(0 63% 50%)',
                    border: '1px solid hsl(0 63% 31% / 0.25)',
                  }}
                >
                  <FaStop className="w-3 h-3" />
                  End
                </button>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          {voiceState === 'idle' && (
            <div className="mb-4">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 font-sans text-center">Try asking</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => {
                      addTranscriptEntry('user', prompt)
                      startSession()
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-sans transition-all duration-200 hover:scale-105"
                    style={{
                      backgroundColor: 'hsl(20 20% 12%)',
                      color: 'hsl(35 15% 55%)',
                      border: '1px solid hsl(20 18% 16%)',
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Clear Transcript */}
          {displayedTranscript.length > 0 && !showSampleData && (
            <div className="flex justify-center mb-3">
              <button
                onClick={clearTranscript}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-sans transition-all duration-200 hover:opacity-80"
                style={{
                  color: 'hsl(35 15% 55%)',
                }}
              >
                <FaTrash className="w-2.5 h-2.5" />
                Clear conversation
              </button>
            </div>
          )}
        </div>

        {/* ===== Agent Info Footer ===== */}
        <div className="px-6 pb-6">
          <AgentInfoSection voiceState={voiceState} />
        </div>
      </div>
    </div>
  )
}
