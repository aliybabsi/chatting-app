import { useState, useEffect, useCallback, useRef } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { useToast } from '@/hooks/use-toast'

// Price feed contract configuration
const PRICE_FEED_ADDRESS = '0x0000000000000000000000000000000000000000' // Replace with deployed contract
const PRICE_FEED_ABI = [
  {
    "inputs": [],
    "name": "updateAllPrices",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const

export interface AutoUpdateState {
  isEnabled: boolean
  nextUpdate: number
  timeUntilUpdate: number
  lastUpdate: number | null
  updateCount: number
  isUpdating: boolean
}

const UPDATE_INTERVAL = 8 * 60 * 60 * 1000 // 8 hours in milliseconds

export function usePriceAutoUpdate() {
  const { isConnected } = useAccount()
  const { toast } = useToast()
  const intervalRef = useRef<NodeJS.Timeout>()
  const [state, setState] = useState<AutoUpdateState>({
    isEnabled: true,
    nextUpdate: Date.now() + UPDATE_INTERVAL,
    timeUntilUpdate: UPDATE_INTERVAL,
    lastUpdate: null,
    updateCount: 0,
    isUpdating: false,
  })

  // Contract interaction
  const { writeContract, data: updateHash, error: updateError } = useWriteContract()
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash: updateHash,
  })

  // Update countdown timer
  useEffect(() => {
    const countdownInterval = setInterval(() => {
      setState(prev => {
        const now = Date.now()
        const timeUntilUpdate = Math.max(0, prev.nextUpdate - now)

        // If countdown reached zero, schedule next update
        if (timeUntilUpdate === 0 && prev.isEnabled) {
          return {
            ...prev,
            nextUpdate: now + UPDATE_INTERVAL,
            timeUntilUpdate: UPDATE_INTERVAL,
          }
        }

        return {
          ...prev,
          timeUntilUpdate,
        }
      })
    }, 1000) // Update every second

    return () => clearInterval(countdownInterval)
  }, [])

  // Auto-update when timer reaches zero
  useEffect(() => {
    if (state.timeUntilUpdate === 0 && state.isEnabled && isConnected) {
      performUpdate()
    }
  }, [state.timeUntilUpdate, state.isEnabled, isConnected])

  // Handle transaction confirmation
  useEffect(() => {
    if (!isConfirming && state.isUpdating) {
      setState(prev => ({
        ...prev,
        isUpdating: false,
        lastUpdate: Date.now(),
        updateCount: prev.updateCount + 1,
      }))

      if (!updateError) {
        toast({
          title: "Prices Updated",
          description: "Crypto prices have been automatically refreshed",
        })
      }
    }
  }, [isConfirming, state.isUpdating, updateError, toast])

  // Handle update errors
  useEffect(() => {
    if (updateError && state.isUpdating) {
      console.error('Auto-update error:', updateError)
      setState(prev => ({ ...prev, isUpdating: false }))

      toast({
        title: "Auto-Update Failed",
        description: "Failed to update prices automatically",
        variant: "destructive",
      })
    }
  }, [updateError, state.isUpdating, toast])

  // Perform the actual price update
  const performUpdate = useCallback(async () => {
    if (!isConnected || PRICE_FEED_ADDRESS === '0x0000000000000000000000000000000000000000') {
      return
    }

    setState(prev => ({ ...prev, isUpdating: true }))

    try {
      writeContract({
        address: PRICE_FEED_ADDRESS as `0x${string}`,
        abi: PRICE_FEED_ABI,
        functionName: 'updateAllPrices',
      })
    } catch (error) {
      console.error('Price update error:', error)
      setState(prev => ({ ...prev, isUpdating: false }))
    }
  }, [isConnected, writeContract])

  // Manual trigger update
  const triggerUpdate = useCallback(async () => {
    if (!state.isEnabled) {
      toast({
        title: "Auto-Update Disabled",
        description: "Enable auto-update to trigger manual updates",
        variant: "destructive",
      })
      return
    }

    await performUpdate()
  }, [state.isEnabled, performUpdate, toast])

  // Toggle auto-update
  const toggleAutoUpdate = useCallback(() => {
    setState(prev => {
      const newEnabled = !prev.isEnabled

      if (newEnabled) {
        // Reset timer when enabling
        const now = Date.now()
        return {
          ...prev,
          isEnabled: true,
          nextUpdate: now + UPDATE_INTERVAL,
          timeUntilUpdate: UPDATE_INTERVAL,
        }
      } else {
        // Clear any pending updates when disabling
        return {
          ...prev,
          isEnabled: false,
          timeUntilUpdate: 0,
        }
      }
    })
  }, [])

  // Reset timer (useful for testing)
  const resetTimer = useCallback(() => {
    const now = Date.now()
    setState(prev => ({
      ...prev,
      nextUpdate: now + UPDATE_INTERVAL,
      timeUntilUpdate: UPDATE_INTERVAL,
    }))
  }, [])

  // Format time remaining
  const formatTimeRemaining = useCallback((milliseconds: number): string => {
    const hours = Math.floor(milliseconds / (1000 * 60 * 60))
    const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000)

    if (hours > 0) {
      return `${hours}h ${minutes}m`
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`
    } else {
      return `${seconds}s`
    }
  }, [])

  // Get next update time
  const getNextUpdateTime = useCallback((): string => {
    if (!state.isEnabled) return 'Disabled'

    const nextUpdateDate = new Date(state.nextUpdate)
    return nextUpdateDate.toLocaleString()
  }, [state.isEnabled, state.nextUpdate])

  return {
    ...state,
    triggerUpdate,
    toggleAutoUpdate,
    resetTimer,
    formatTimeRemaining,
    getNextUpdateTime,
    isContractConfigured: PRICE_FEED_ADDRESS !== '0x0000000000000000000000000000000000000000',
  }
}