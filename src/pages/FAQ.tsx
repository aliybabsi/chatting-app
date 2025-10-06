import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { ArrowLeft, MessageCircle, Shield, Wallet } from "lucide-react"
import { Link } from "react-router-dom"

const FAQ = () => {
  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="px-6 py-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold">AMAS Messenger</h1>
          </Link>
          <Link to="/">
            <Button variant="outline" className="border-border/20">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-6 animate-glow">
              <MessageCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-4xl font-bold mb-4">Frequently Asked Questions</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need to know about AMAS Messenger and Web3 communication.
            </p>
          </div>

          <Card className="p-8 shadow-medium">
            <Accordion type="single" collapsible className="w-full space-y-4">
              <AccordionItem value="what-is-ens">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-primary" />
                    What is AMAS Messenger?
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  AMAS Messenger is a decentralized messaging platform that allows users to communicate using Ethereum Name Service (ENS) identities. Instead of traditional usernames, you own your identity on the blockchain, making it secure, decentralized, and interoperable across the entire Web3 ecosystem.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="how-it-works">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-5 h-5 text-primary" />
                    How does it work?
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Connect your Ethereum wallet, register a unique username that becomes your ENS identity, and start messaging other users. Your identity and messages are secured by blockchain technology, ensuring privacy and ownership of your digital identity.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="wallet-connection">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-3">
                    <Wallet className="w-5 h-5 text-primary" />
                    What wallets are supported?
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  We support all major Ethereum wallets including MetaMask, WalletConnect-compatible wallets, Coinbase Wallet, and many others. Simply connect your preferred wallet to get started.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="username-rules">
                <AccordionTrigger className="text-left">
                  What are the username requirements?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Usernames must be between 3-20 characters long and can only contain lowercase letters and numbers. Each username is unique and becomes your ENS identity that others can use to find and message you.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="profile-image">
                <AccordionTrigger className="text-left">
                  How do profile images work?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Profile images are stored on IPFS (InterPlanetary File System) for decentralized storage. Upload any image during registration, and it will be permanently associated with your ENS identity across the platform.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="security">
                <AccordionTrigger className="text-left">
                  Is my data secure?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Yes! Your identity is secured by Ethereum blockchain technology. Smart contracts ensure that only you can update your profile, and your ENS identity is truly owned by you, not controlled by any centralized platform.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="costs">
                <AccordionTrigger className="text-left">
                  Are there any costs involved?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Registration and profile updates require small transaction fees (gas fees) to interact with the Ethereum blockchain. These fees go to the network, not to us, and ensure the security and decentralization of your identity.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="getting-started">
                <AccordionTrigger className="text-left">
                  How do I get started?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Simply click "Launch AMAS Messenger" on our homepage, connect your Ethereum wallet, choose a unique username, upload a profile image, and you're ready to start messaging in the Web3 world!
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>

          {/* CTA Section */}
          <div className="text-center mt-12">
            <h3 className="text-2xl font-bold mb-4">Ready to Get Started?</h3>
            <p className="text-muted-foreground mb-6">
              Join the future of Web3 communication today.
            </p>
            <Link to="/register">
              <Button variant="web3" size="lg">
                Create Your Identity
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export default FAQ