"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import Image from "next/image"

interface Offer {
  id: number
  name: string
  image: string | null
  category: string
  payoutAmount: string
}

export function AnimatedOffers() {
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchOffers() {
      try {
        const res = await fetch("/api/home-offers")
        const data = await res.json()
        if (data.offers) {
          setOffers(data.offers.slice(0, 30))
        }
      } catch {
        // Silently fail
      } finally {
        setLoading(false)
      }
    }
    fetchOffers()
  }, [])

  if (loading || offers.length === 0) return null

  const innerRing = offers.slice(0, 8)
  const middleRing = offers.slice(8, 18)
  const outerRing = offers.slice(18, 30)

  return (
    <section className="py-20 overflow-hidden bg-gradient-to-b from-gray-50 to-white">
      <div className="mx-auto max-w-7xl px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-brand-600 font-semibold text-sm tracking-wide uppercase mb-3"
          >
            Explore Our Offers
          </motion.p>
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl font-bold text-gray-900"
          >
            800+ Premium Offers
          </motion.h2>
        </div>

        {/* Orbital Animation */}
        <div className="relative h-[420px] sm:h-[520px] flex items-center justify-center">
          {/* Glow Effect */}
          <div className="absolute w-48 h-48 bg-brand-400/20 rounded-full blur-3xl" />
          
          {/* Center */}
          <motion.div 
            initial={{ scale: 0 }}
            whileInView={{ scale: 1 }}
            transition={{ type: "spring", duration: 0.8 }}
            className="absolute z-20 w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center shadow-2xl shadow-brand-500/40"
          >
            <div className="text-center text-white">
              <p className="text-xl sm:text-2xl font-bold">800+</p>
              <p className="text-[10px] sm:text-xs opacity-80">Offers</p>
            </div>
          </motion.div>

          {/* Inner Ring */}
          <div className="absolute w-[200px] h-[200px] sm:w-[260px] sm:h-[260px] rounded-full border border-dashed border-gray-200">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
              className="relative w-full h-full"
            >
              {innerRing.map((offer, i) => {
                const angle = (i / innerRing.length) * 360
                const rad = (angle * Math.PI) / 180
                const r = 100
                const smR = 130
                return (
                  <motion.div
                    key={offer.id}
                    className="absolute w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white shadow-md border-2 border-white overflow-hidden"
                    style={{
                      left: `calc(50% + ${Math.cos(rad) * r}px - 20px)`,
                      top: `calc(50% + ${Math.sin(rad) * r}px - 20px)`,
                    }}
                    animate={{ rotate: -360 }}
                    transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                    whileHover={{ scale: 1.4, zIndex: 50 }}
                  >
                    {offer.image ? (
                      <Image src={offer.image} alt={offer.name} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-brand-400 to-brand-500 flex items-center justify-center text-white text-[10px] font-bold">
                        {offer.name.charAt(0)}
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </motion.div>
          </div>

          {/* Middle Ring */}
          <div className="absolute w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] rounded-full border border-dashed border-gray-200/60">
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
              className="relative w-full h-full"
            >
              {middleRing.map((offer, i) => {
                const angle = (i / middleRing.length) * 360
                const rad = (angle * Math.PI) / 180
                const r = 160
                const smR = 200
                return (
                  <motion.div
                    key={offer.id}
                    className="absolute w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-white shadow-md border-2 border-white overflow-hidden"
                    style={{
                      left: `calc(50% + ${Math.cos(rad) * r}px - 22px)`,
                      top: `calc(50% + ${Math.sin(rad) * r}px - 22px)`,
                    }}
                    animate={{ rotate: 360 }}
                    transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                    whileHover={{ scale: 1.4, zIndex: 50 }}
                  >
                    {offer.image ? (
                      <Image src={offer.image} alt={offer.name} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-brand-400 to-pink-500 flex items-center justify-center text-white text-[10px] font-bold">
                        {offer.name.charAt(0)}
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </motion.div>
          </div>

          {/* Outer Ring */}
          <div className="absolute w-[440px] h-[440px] sm:w-[540px] sm:h-[540px] rounded-full border border-dashed border-gray-200/40">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 55, repeat: Infinity, ease: "linear" }}
              className="relative w-full h-full"
            >
              {outerRing.map((offer, i) => {
                const angle = (i / outerRing.length) * 360
                const rad = (angle * Math.PI) / 180
                const r = 220
                const smR = 270
                return (
                  <motion.div
                    key={offer.id}
                    className="absolute w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white shadow-md border-2 border-white overflow-hidden opacity-70"
                    style={{
                      left: `calc(50% + ${Math.cos(rad) * r}px - 20px)`,
                      top: `calc(50% + ${Math.sin(rad) * r}px - 20px)`,
                    }}
                    animate={{ rotate: -360 }}
                    transition={{ duration: 55, repeat: Infinity, ease: "linear" }}
                    whileHover={{ scale: 1.4, zIndex: 50, opacity: 1 }}
                  >
                    {offer.image ? (
                      <Image src={offer.image} alt={offer.name} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center text-white text-[10px] font-bold">
                        {offer.name.charAt(0)}
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </motion.div>
          </div>
        </div>

        {/* Stats */}
        <div className="flex justify-center gap-10 sm:gap-16 mt-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <p className="text-2xl sm:text-3xl font-bold text-gray-900">$500K+</p>
            <p className="text-sm text-gray-500">Paid Out</p>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-center"
          >
            <p className="text-2xl sm:text-3xl font-bold text-gray-900">150+</p>
            <p className="text-sm text-gray-500">Countries</p>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center"
          >
            <p className="text-2xl sm:text-3xl font-bold text-gray-900">10K+</p>
            <p className="text-sm text-gray-500">Publishers</p>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
