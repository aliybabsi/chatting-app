import { useState, useEffect } from 'react'
import { useAccount } from 'wagmi'
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { MessageCircle, Search, Users, Settings, Plus } from "lucide-react"
import { Link, Navigate } from "react-router-dom"
import { useContractRead, useUserProfile } from '@/hooks/useContract'

interface User {
  wallet: string
  name: string
  ipfsHash: string
  registeredAt: bigint
}

const Chat = () => {
  const { isConnected } = useAccount()
  const { isRegistered, userProfile } = useUserProfile()
  const { allUsers, refetchAllUsers } = useContractRead()
  const [searchTerm, setSearchTerm] = useState('')
  const [users, setUsers] = useState<User[]>([])

  console.log('Chat page state:', { isConnected, isRegistered, userProfile })
  
  // Redirect if not connected or not registered
  if (!isConnected) {
    return <Navigate to="/connect" replace />
  }

  if (!isRegistered) {
    console.log('User not registered, redirecting to register page')
    return <Navigate to="/register" replace />
  }

  // Process all users data
  useEffect(() => {
    if (allUsers) {
      const [wallets, names, ipfsHashes, timestamps] = allUsers
      const processedUsers: User[] = wallets.map((wallet, index) => ({
        wallet,
        name: names[index],
        ipfsHash: ipfsHashes[index],
        registeredAt: timestamps[index],
      }))
      setUsers(processedUsers)
    }
  }, [allUsers])

  // Filter users based on search
  const filteredUsers = users.filter(user =>
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.wallet.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Mock IPFS gateway URL (replace with your preferred gateway)
  const getImageUrl = (ipfsHash: string) => {
    return `https://ipfs.io/ipfs/${ipfsHash}`
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl font-bold">AMAS Messenger</h1>
            </Link>

            <div className="flex items-center space-x-4">
              {userProfile && (
                <div className="flex items-center space-x-2">
                  <Avatar className="w-8 h-8">
                    <AvatarImage 
                      src={userProfile.ipfsHash ? getImageUrl(userProfile.ipfsHash) : undefined}
                      alt={userProfile.name}
                    />
                    <AvatarFallback>
                      {userProfile.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <Badge variant="secondary">{userProfile.name}</Badge>
                </div>
              )}
              <ConnectButton showBalance={false} />
            </div>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-73px)]">
        {/* Sidebar - User List */}
        <aside className="w-80 border-r bg-card/30 backdrop-blur-sm">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="w-5 h-5" />
                Users ({filteredUsers.length})
              </h2>
              <Button size="sm" variant="outline" onClick={() => refetchAllUsers()}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* User List */}
            <div className="space-y-2">
              {filteredUsers.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    {searchTerm ? 'No users found' : 'No users registered yet'}
                  </p>
                </div>
              ) : (
                filteredUsers.map((user) => (
                  <Link to={`${user.wallet}`} className=''>
                  <Card 
                    key={user.wallet}
                    className="p-4 hover:shadow-soft transition-smooth mb-2 cursor-pointer hover:bg-accent/50"
                  >
                    <div className="flex items-center space-x-3">
                      <Avatar className="w-12 h-12">
                        <AvatarImage 
                          src={user.ipfsHash ? getImageUrl(user.ipfsHash) : undefined}
                          alt={user.name}
                        />
                        <AvatarFallback className="bg-gradient-primary text-white">
                          {user.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium truncate">{user.name}</h3>
                        <p className="text-sm text-muted-foreground truncate">
                          {user.wallet.slice(0, 6)}...{user.wallet.slice(-4)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Joined {new Date(Number(user.registeredAt) * 1000).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </Card>
                  </Link>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col">
          <div className="flex-1 flex items-center justify-center bg-gradient-subtle">
            <div className="text-center max-w-md">
              <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-6 animate-glow">
                <MessageCircle className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold mb-4">Welcome to AMAS Messenger</h3>
              <p className="text-muted-foreground mb-6">
                Select a user from the sidebar to start a conversation. Your messages are secured by blockchain technology.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/chat/0x1234abcd">
                  <Button variant="web3">
                    Start Conversation
                  </Button>
                </Link>
                <Button variant="outline">
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </Button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default Chat