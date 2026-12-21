"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { ArrowRight, ChevronLeft, ChevronRight, BadgeCheck, CircleDashed, ExternalLink } from "lucide-react"
import { OfferIcon } from "./offer-icon"
import { RewardDemo } from "./reward-demo"
import type { LandingOffer } from "@/lib/landing-data"

const PAGE_SIZE = 8

export function OfferGallery({ offers }: { offers: LandingOffer[] }) {
  const gallery = useRef<HTMLElement>(null)
  const [device, setDevice] = useState("All")
  const [page, setPage] = useState(0)
  if (!offers.length) return null

  const worksOn = (offer: LandingOffer, platform: string) =>
    platform === "All" || offer.platform === "All devices" || offer.platform.includes(platform)
  const devices = ["All", "Android", "iOS", "Web"].filter((p) => offers.some((o) => worksOn(o, p)))
  const matches = offers.filter((o) => worksOn(o, device))
  const pages = Math.ceil(matches.length / PAGE_SIZE)
  const current = Math.min(page, pages - 1)
  const visible = matches.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const showPage = (next: number) => {
    setPage(next)
    if (gallery.current && gallery.current.getBoundingClientRect().top < 0) {
      gallery.current.scrollIntoView({ block: "start" })
    }
  }
  return (
    <section ref={gallery} className="front-width front-market" aria-labelledby="market-title">
      <div className="market-header">
        <div>
          <p className="front-kicker"><i /> Marketplace</p>
          <h2 id="market-title">Explore live offers</h2>
        </div>
        <div role="group" aria-label="Filter by device" className="front-switch">
          {devices.map((d) => (
            <button type="button" key={d} aria-pressed={device === d} onClick={() => {setDevice(d); setPage(0)}}>{d}</button>
          ))}
        </div>
      </div>
      <ul key={device + current} className="market-offers">
        {visible.map((o) => (
          <li key={o.id}>
            <OfferIcon src={o.image} name={o.name} className="market-icon" />
            <div>
              <strong title={o.name}>{o.name}</strong>
              <span>{o.platform} · {o.type}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="market-footer">
        <p>Availability varies by country and device. <Link href="/sign-up">See all offers <ExternalLink size={13} /></Link></p>
        {pages > 1 && (
          <div className="market-pager">
            <button type="button" aria-label="Previous offers" disabled={!current} onClick={() => showPage(current - 1)}><ChevronLeft size={18} /></button>
            <span role="status" aria-atomic="true">{current + 1} / {pages}</span>
            <button type="button" aria-label="Next offers" disabled={current + 1 === pages} onClick={() => showPage(current + 1)}><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
    </section>
  )
}

const tours = [
  {
    label: "Publishers",
    title: "Your app. Your rewards.",
    steps: [
      ["Make it yours", "Set your colours, currency and exchange rate."],
      ["Embed one link", "Open your wall on the web or in a WebView. No SDK required."],
      ["Credit your users", "Receive a postback with the user ID and reward for each approved action."],
    ],
    href: "/docs",
    action: "Read the integration guide",
  },
  {
    label: "Advertisers",
    title: "Pay for progress.",
    steps: [
      ["Choose your audience", "Tell us which countries and devices you want to reach."],
      ["Set your milestones", "Choose the actions that count, from an install to an in-game purchase."],
      ["Track results", "Review conversions and pay for verified actions."],
    ],
    href: "/contact?topic=advertising",
    action: "Plan a campaign",
  },
]

const milestones = [
  { label: "Install and open", cents: 40 },
  { label: "Reach level 10", cents: 120 },
  { label: "Reach level 30", cents: 300 },
]

function CampaignDemo({ game }: { game: LandingOffer }) {
  const [count, setCount] = useState(1)
  const cost = milestones.slice(0, count).reduce((sum, m) => sum + m.cents, 0)
  return (
    <div className="front-campaign">
      <div className="flex items-center gap-3">
        <OfferIcon src={game.image} name={game.name} className="size-12 rounded-xl" />
        <div><strong>{game.name}</strong><p>Sample campaign</p></div>
      </div>
      <ol>{milestones.map(({label, cents}, i) => (
        <li key={label} data-reached={i < count}>
          {i < count ? <BadgeCheck size={20} /> : <CircleDashed size={20} />}
          {label}<strong>${(cents / 100).toFixed(2)}</strong>
        </li>
      ))}</ol>
      <p role="status">Example cost <b>${(cost / 100).toFixed(2)}</b></p>
      <button className="front-primary" type="button" onClick={() => setCount(count === milestones.length ? 0 : count + 1)}>
        {count === milestones.length ? "Reset demo" : "Complete next milestone"} <ArrowRight size={17} />
      </button>
    </div>
  )
}

export function ProductTour({ samples }: { samples: LandingOffer[] }) {
  const [selected, setSelected] = useState(0)
  const tour = tours[selected]
  return (
    <section id="demo" className="front-tour" aria-labelledby="tour-title">
      <div className="front-width">
        <div className="front-switch" role="group" aria-label="Choose product demo">
          {tours.map(({label}, i) => <button type="button" key={label} aria-pressed={i === selected}
            onClick={() => setSelected(i)}>{label}</button>)}
        </div>
        <div className="tour-copy">
          <h2 id="tour-title">{tour.title}</h2>
          <ol>{tour.steps.map(([title, text], i) => (
            <li key={title}>
              <span>0{i+1}</span>
              <div><strong>{title}</strong><p>{text}</p></div>
            </li>
          ))}</ol>
          <Link href={tour.href}>{tour.action} <ArrowRight size={18} /></Link>
        </div>
        <div className="tour-example" key={selected}>
          {selected === 0 ? <RewardDemo offers={samples} /> : <CampaignDemo game={samples[0]} />}
        </div>
      </div>
    </section>
  )
}
