import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount } from 'wagmi'
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Wallet, Shield, Users, ArrowRight } from "lucide-react"
import { Link, Navigate } from "react-router-dom"
import { useUserProfile } from '@/hooks/useContract'
import { useEffect } from 'react'

const Connect = () => {
  const { isConnected, address } = useAccount()
  const { isRegistered } = useUserProfile()

  // Redirect based on registration status
  useEffect(() => {
    if (isConnected && isRegistered) {
      // User is connected and registered, redirect to chat
    }
  }, [isConnected, isRegistered])

  if (isConnected && isRegistered) {
    return <Navigate to="/chat" replace />
  }

  if (isConnected && !isRegistered) {
    return <Navigate to="/register" replace />
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="px-6 py-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold">AMAS Messenger</h1>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-6 animate-glow">
              <Wallet className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-4xl font-bold mb-4">Connect Your Wallet</h2>
            <p className="text-lg text-muted-foreground max-w-md mx-auto">
              Connect your Ethereum wallet to access AMAS Messenger and start communicating on Web3.
            </p>
          </div>

          <Card className="p-8 mb-8 shadow-medium">
            <div className="text-center">
              <h3 className="text-xl font-semibold mb-4">Choose Your Wallet</h3>
              <p className="text-muted-foreground mb-6">
                We support all popular Ethereum wallets including MetaMask, WalletConnect, and more.
              </p>
              
              <div className="flex justify-center">
                <ConnectButton.Custom>
                  {({
                    account,
                    chain,
                    openAccountModal,
                    openChainModal,
                    openConnectModal,
                    authenticationStatus,
                    mounted,
                  }) => {
                    const ready = mounted && authenticationStatus !== 'loading'
                    const connected =
                      ready &&
                      account &&
                      chain &&
                      (!authenticationStatus ||
                        authenticationStatus === 'authenticated')

                    return (
                      <div
                        {...(!ready && {
                          'aria-hidden': true,
                          'style': {
                            opacity: 0,
                            pointerEvents: 'none',
                            userSelect: 'none',
                          },
                        })}
                      >
                        {(() => {
                          if (!connected) {
                            return (
                              <Button 
                                onClick={openConnectModal} 
                                variant="connect" 
                                size="xl"
                                className="w-full"
                              >
                                Connect Wallet
                                <ArrowRight className="w-5 h-5 ml-2" />
                              </Button>
                            )
                          }

                          if (chain.unsupported) {
                            return (
                              <Button 
                                onClick={openChainModal} 
                                variant="destructive"
                                size="xl"
                              >
                                Wrong network
                              </Button>
                            )
                          }

                          return (
                            <div className="flex gap-3">
                              <Button
                                onClick={openChainModal}
                                variant="outline"
                                className="flex items-center gap-2"
                              >
                                {chain.hasIcon && (
                                  <div
                                    style={{
                                      background: chain.iconBackground,
                                      width: 12,
                                      height: 12,
                                      borderRadius: 999,
                                      overflow: 'hidden',
                                      marginRight: 4,
                                    }}
                                  >
                                    {chain.iconUrl && (
                                      <img
                                        alt={chain.name ?? 'Chain icon'}
                                        src={chain.iconUrl}
                                        style={{ width: 12, height: 12 }}
                                      />
                                    )}
                                  </div>
                                )}
                                {chain.name}
                              </Button>

                              <Button 
                                onClick={openAccountModal} 
                                variant="web3"
                              >
                                {account.displayName}
                                {account.displayBalance
                                  ? ` (${account.displayBalance})`
                                  : ''}
                              </Button>
                            </div>
                          )
                        })()}
                      </div>
                    )
                  }}
                </ConnectButton.Custom>
              </div>
            </div>
          </Card>

          {/* Features */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Shield className="w-6 h-6 text-primary" />
              </div>
              <h4 className="font-semibold mb-2">Secure</h4>
              <p className="text-sm text-muted-foreground">
                Your wallet stays secure with industry-standard encryption
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6 text-primary" />
              </div>
              <h4 className="font-semibold mb-2">Decentralized</h4>
              <p className="text-sm text-muted-foreground">
                Built on Ethereum for true decentralized communication
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Wallet className="w-6 h-6 text-primary" />
              </div>
              <h4 className="font-semibold mb-2">Easy</h4>
              <p className="text-sm text-muted-foreground">
                Simple one-click connection to get started
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Connect