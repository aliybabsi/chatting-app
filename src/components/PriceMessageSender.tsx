import React, { useEffect, useState } from 'react'
import { useAccount } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { usePriceAutoUpdate } from '@/hooks/usePriceAutoUpdate'
import { useMessageSigning } from '@/hooks/useMessageSigning'
import { useMessageBatch } from '@/hooks/useMessageBatch'
import { useReadContract } from 'wagmi'

// Price feed contract configuration
const PRICE_FEED_ADDRESS = '0x405bd5abc2f199e02717ea40d64dc8b822369f3c' // Replace with deployed contract
const PRICE_FEED_ABI = [
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			},
			{
				"internalType": "address",
				"name": "feedAddress",
				"type": "address"
			},
			{
				"internalType": "string",
				"name": "description",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "heartbeat",
				"type": "uint256"
			}
		],
		"name": "addPricePair",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			},
			{
				"indexed": false,
				"internalType": "address",
				"name": "feedAddress",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "description",
				"type": "string"
			}
		],
		"name": "PricePairAdded",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "PricePairRemoved",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			},
			{
				"indexed": false,
				"internalType": "int256",
				"name": "price",
				"type": "int256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"name": "PriceUpdated",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "removePricePair",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "updateAllPrices",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "updatePrice",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "BTC_ETH",
		"outputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "BTC_USD",
		"outputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "ETH_USD",
		"outputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "getAllPrices",
		"outputs": [
			{
				"internalType": "string",
				"name": "btcPrice",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "ethPrice",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "btcEthRatio",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "getFormattedPrice",
		"outputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "getPrice",
		"outputs": [
			{
				"internalType": "int256",
				"name": "price",
				"type": "int256"
			},
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "getPricePair",
		"outputs": [
			{
				"internalType": "address",
				"name": "feedAddress",
				"type": "address"
			},
			{
				"internalType": "string",
				"name": "description",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "heartbeat",
				"type": "uint256"
			},
			{
				"internalType": "bool",
				"name": "isActive",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "pairId",
				"type": "bytes32"
			}
		],
		"name": "isPriceStale",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"name": "latestPrices",
		"outputs": [
			{
				"internalType": "int256",
				"name": "price",
				"type": "int256"
			},
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			},
			{
				"internalType": "uint80",
				"name": "roundId",
				"type": "uint80"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "owner",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"name": "pricePairs",
		"outputs": [
			{
				"internalType": "address",
				"name": "feedAddress",
				"type": "address"
			},
			{
				"internalType": "string",
				"name": "description",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "heartbeat",
				"type": "uint256"
			},
			{
				"internalType": "bool",
				"name": "isActive",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
] as const

interface PriceMessageSenderProps {
  recipientAddress: `0x${string}`
  enabled?: boolean
}

export function PriceMessageSender({ recipientAddress, enabled = true }: PriceMessageSenderProps) {
  const { address } = useAccount()
  const { toast } = useToast()
  const [lastPriceMessage, setLastPriceMessage] = useState<string>('')

  const messageSigning = useMessageSigning()
  const messageBatch = useMessageBatch()
  const autoUpdate = usePriceAutoUpdate()

  // Read current prices
  const { data: priceData, refetch: refetchPrices } = useReadContract({
    address: PRICE_FEED_ADDRESS as `0x${string}`,
    abi: PRICE_FEED_ABI,
    functionName: 'getAllPrices',
    query: {
      enabled: enabled && !!address && PRICE_FEED_ADDRESS !== '0x405bd5abc2f199e02717ea40d64dc8b822369f3c',
    },
  })

  // Send price message when auto-update completes
  useEffect(() => {
    if (!enabled || !priceData || !address || !recipientAddress) return

    const sendPriceMessage = async () => {
      try {
		const [btcPrice, ethPrice, btcEthRatio] = priceData as readonly [string, string, string, bigint]

        // Create price message
        const priceMessage = createPriceMessage(btcPrice, ethPrice, btcEthRatio)

        // Avoid sending duplicate messages
        if (priceMessage === lastPriceMessage) {
          return
        }

        // Get nonce for signing
        // Note: In a real implementation, you'd get the nonce from the message contract
        const nonce = BigInt(Date.now())

        // Sign and send the message
        const signedMessage = await messageSigning.signMessageAsync(
          recipientAddress,
          priceMessage,
          nonce
        )

        if (signedMessage) {
          // Queue for batch submission if on L2
          messageBatch.queueMessage(signedMessage)
          setLastPriceMessage(priceMessage)

          toast({
            title: "Price Update Sent",
            description: "Latest crypto prices sent to chat",
          })
        }
      } catch (error) {
        console.error('Failed to send price message:', error)
        toast({
          title: "Price Message Failed",
          description: "Failed to send price update to chat",
          variant: "destructive",
        })
      }
    }

    // Only send when auto-update completes (not on manual updates)
    if (autoUpdate.lastUpdate && autoUpdate.lastUpdate > Date.now() - 60000) { // Within last minute
      sendPriceMessage()
    }
  }, [autoUpdate.lastUpdate, priceData, address, recipientAddress, enabled, lastPriceMessage])

  // Refresh prices when auto-update triggers
  useEffect(() => {
    if (enabled && autoUpdate.lastUpdate) {
      refetchPrices()
    }
  }, [autoUpdate.lastUpdate, enabled, refetchPrices])

  return null // This component doesn't render anything
}

/**
 * Create a formatted price message
 */
function createPriceMessage(btcPrice: string, ethPrice: string, btcEthRatio: string): string {
  const formatPrice = (price: string) => {
    if (price === 'N/A') return 'N/A'
    // Remove $ and format nicely
    return price.replace('$', '').replace(',', '')
  }

  const btc = formatPrice(btcPrice)
  const eth = formatPrice(ethPrice)
  const ratio = btcEthRatio === 'N/A' ? 'N/A' : btcEthRatio

  return `📊 BTC: $${btc} | ETH: $${eth} | BTC/ETH: ${ratio}`
}

/**
 * Hook to use price message sender in components
 */
export function usePriceMessageSender(recipientAddress: `0x${string}`, enabled = true) {
  const [isEnabled, setIsEnabled] = useState(enabled)

  const togglePriceMessages = () => {
    setIsEnabled(!isEnabled)
  }

  return {
    isEnabled,
    togglePriceMessages,
    PriceMessageSender: () => (
      <PriceMessageSender
        recipientAddress={recipientAddress}
        enabled={isEnabled}
      />
    ),
  }
}