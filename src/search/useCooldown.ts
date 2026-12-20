import { useEffect, useRef, useState } from 'react'

export function useCooldown() {
  const [seconds, setSeconds] = useState(0)
  const deadline = useRef(0)
  const countingDown = seconds > 0
  useEffect(() => {
    if (!countingDown) return
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countingDown])

  function startCooldown(seconds: number) {
    deadline.current = Date.now() + seconds * 1000
    setSeconds(seconds)
  }
  return { seconds, startCooldown }
}
