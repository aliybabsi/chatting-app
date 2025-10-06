import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { TrendingUp, TrendingDown, RefreshCw, DollarSign, Coins, BarChart3 } from "lucide-react"
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { usePriceAutoUpdate } from '@/hooks/usePriceAutoUpdate'

// Price feed contract configuration
const PRICE_FEED_ADDRESS = '0x0000000000000000000000000000000000000000' // Replace with deployed contract
const PRICE_FEED_ABI = [
  {
    "inputs": [],
    "name": "getAllPrices",
    "outputs": [
      { "internalType": "string", "name": "btcPrice", "type": "string" },
      { "internalType": "string", "name": "ethPrice", "type": "string" },
      { "internalType": "string", "name": "btcEthRatio", "type": "string" },
      { "internalType": "uint256", "name": "timestamp", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "updateAllPrices",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const

interface PriceData {
  btcPrice: string
  ethPrice: string
  btcEthRatio: string
  timestamp: bigint
  lastUpdate: number
}

interface PriceChange {
  value: number
  isPositive: boolean
  formatted: string
}

export function PriceWidget() {
  const { isConnected } = useAccount()
  const { toast } = useToast()
  const [priceData, setPriceData] = useState<PriceData | null>(null)
  const [previousPrices, setPreviousPrices] = useState<{btc: string, eth: string} | null>(null)

  // Auto-update functionality
  const autoUpdate = usePriceAutoUpdate()

  // Read current prices
  const { data: contractData, refetch: refetchPrices } = useReadContract({
    address: PRICE_FEED_ADDRESS as `0x${string}`,
    abi: PRICE_FEED_ABI,
    functionName: 'getAllPrices',
    query: {
      enabled: isConnected && PRICE_FEED_ADDRESS !== '0x0000000000000000000000000000000000000000',
    },
  })

  // Use auto-update for contract interactions
  const isUpdating = autoUpdate.isUpdating
  const isConfirming = false // Handled by auto-update hook

  // Update price data when contract data changes
  useEffect(() => {
    if (contractData) {
      const [btcPrice, ethPrice, btcEthRatio, timestamp] = contractData as [string, string, string, bigint]

      // Store previous prices for change calculation
      if (priceData) {
        setPreviousPrices({
          btc: priceData.btcPrice,
          eth: priceData.ethPrice,
        })
      }

      setPriceData({
        btcPrice,
        ethPrice,
        btcEthRatio,
        timestamp,
        lastUpdate: Date.now(),
      })
    }
  }, [contractData])

  // Auto-update prices every 8 hours
  useEffect(() => {
    if (!isConnected) return

    const updateInterval = setInterval(() => {
      handleUpdatePrices()
    }, 8 * 60 * 60 * 1000) // 8 hours

    return () => clearInterval(updateInterval)
  }, [isConnected])

  // Handle manual price update using auto-update hook
  const handleUpdatePrices = async () => {
    if (!autoUpdate.isContractConfigured) {
      toast({
        title: "Price Feed Not Configured",
        description: "Price feed contract address not set",
        variant: "destructive",
      })
      return
    }

    await autoUpdate.triggerUpdate()
    refetchPrices() // Refresh prices after update
  }

  // Calculate price changes
  const getPriceChange = (current: string, previous: string): PriceChange | null => {
    if (!previous || !current || current === 'N/A' || previous === 'N/A') return null

    // Extract numeric values (remove $ and convert to numbers)
    const currentNum = parseFloat(current.replace('$', '').replace(',', ''))
    const previousNum = parseFloat(previous.replace('$', '').replace(',', ''))

    if (isNaN(currentNum) || isNaN(previousNum)) return null

    const change = ((currentNum - previousNum) / previousNum) * 100
    return {
      value: Math.abs(change),
      isPositive: change >= 0,
      formatted: `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`
    }
  }

  const btcChange = previousPrices ? getPriceChange(priceData?.btcPrice || '', previousPrices.btc) : null
  const ethChange = previousPrices ? getPriceChange(priceData?.ethPrice || '', previousPrices.eth) : null

  // Format last update time
  const getLastUpdateText = () => {
    if (!priceData) return 'Never'

    const minutes = Math.floor((Date.now() - priceData.lastUpdate) / (1000 * 60))
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`

    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`

    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  if (!isConnected) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-center">
            Connect wallet to view crypto prices
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Crypto Prices
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUpdatePrices}
            disabled={isUpdating || !autoUpdate.isContractConfigured}
          >
            <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Last updated: {getLastUpdateText()}
          </p>
          {autoUpdate.isEnabled && (
            <p className="text-xs text-muted-foreground">
              Next update: {autoUpdate.formatTimeRemaining(autoUpdate.timeUntilUpdate)}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Badge
              variant={autoUpdate.isEnabled ? "default" : "secondary"}
              className="text-xs"
            >
              Auto-update {autoUpdate.isEnabled ? 'ON' : 'OFF'}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={autoUpdate.toggleAutoUpdate}
              className="h-5 px-2 text-xs"
            >
              {autoUpdate.isEnabled ? 'Disable' : 'Enable'}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* BTC/USD */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center">
              <Coins className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-medium">BTC/USD</p>
              <p className="text-xs text-muted-foreground">Bitcoin</p>
            </div>
          </div>
          <div className="text-right">
            {priceData?.btcPrice ? (
              <>
                <p className="font-bold text-lg">{priceData.btcPrice}</p>
                {btcChange && (
                  <div className={`flex items-center gap-1 text-xs ${
                    btcChange.isPositive ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {btcChange.isPositive ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {btcChange.formatted}
                  </div>
                )}
              </>
            ) : (
              <Skeleton className="h-6 w-20" />
            )}
          </div>
        </div>

        {/* ETH/USD */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-white"></div>
            </div>
            <div>
              <p className="font-medium">ETH/USD</p>
              <p className="text-xs text-muted-foreground">Ethereum</p>
            </div>
          </div>
          <div className="text-right">
            {priceData?.ethPrice ? (
              <>
                <p className="font-bold text-lg">{priceData.ethPrice}</p>
                {ethChange && (
                  <div className={`flex items-center gap-1 text-xs ${
                    ethChange.isPositive ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {ethChange.isPositive ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {ethChange.formatted}
                  </div>
                )}
              </>
            ) : (
              <Skeleton className="h-6 w-20" />
            )}
          </div>
        </div>

        {/* BTC/ETH Ratio */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-medium">BTC/ETH</p>
              <p className="text-xs text-muted-foreground">Ratio</p>
            </div>
          </div>
          <div className="text-right">
            {priceData?.btcEthRatio ? (
              <p className="font-bold text-lg">{priceData.btcEthRatio}</p>
            ) : (
              <Skeleton className="h-6 w-16" />
            )}
          </div>
        </div>

        {/* Status */}
        <div className="pt-2 border-t space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Powered by Chainlink</span>
            <Badge variant="outline" className="text-xs">
              Live Data
            </Badge>
          </div>
          {autoUpdate.updateCount > 0 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Updates: {autoUpdate.updateCount}</span>
              <span>Next: {autoUpdate.getNextUpdateTime()}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default PriceWidget