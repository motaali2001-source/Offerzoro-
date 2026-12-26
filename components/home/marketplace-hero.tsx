import Link from "next/link"
import Image from "next/image"
import { ArrowUpRight, ArrowRight, Play, Globe2, Layers3, Coins, Wallet, Code2, Check } from "lucide-react"
import { roundDownForDisplay, type LandingStats } from "@/lib/landing-data"

function figure(n: number) {
  const { value, plus } = roundDownForDisplay(n)
  return value + (plus ? "+" : "")
}

function RewardArt() {
  return (
    <div className="play-scene" aria-hidden="true">
      <div className="play-halo" />
      <svg className="play-stars" viewBox="0 0 700 600" fill="currentColor">
        {Array.from({ length: 95 }, (_, i) => (
          <circle key={i} cx={(i * 139 + i * i * 11) % 700} cy={(i * 137 + 89) % 600}
            r={i % 8 === 0 ? 1.9 : 1} opacity={.16 + .14 * (i % 5)} />
        ))}
        {[[128, 316, 9], [353, 62, 10], [620, 203, 13], [429, 518, 7], [71, 394, 5]].map(([x, y, size]) => (
          <path key={x} transform={`translate(${x} ${y}) scale(${size / 10})`} d="M0-10 Q1-1 9 0 Q1 1 0 10 Q-1 1-9 0 Q-1-1 0-10" />
        ))}
      </svg>
      <div className="play-rings"><i/><i/><i/></div>
      <Image className="play-controller" src="/images/offerzoro-play.webp" width={1254} height={1254}
        alt="" priority unoptimized />
      <div className="play-award">
        <span><Check size={21} strokeWidth={3} /></span>
        <div><small>Level 10 complete</small><strong>+2,400 coins</strong></div>
      </div>
    </div>
  )
}

export function MarketplaceHero({ stats }: { stats: LandingStats | null }) {
  const metrics = [
    stats && stats.liveOffers >= 50
      ? { Icon: Layers3, value: figure(stats.liveOffers), label: "Live offers" }
      : { Icon: Coins, value: "Free", label: "Publisher accounts" },
    stats && stats.countries >= 10
      ? { Icon: Globe2, value: figure(stats.countries), label: "Countries & regions" }
      : { Icon: Code2, value: "No SDK", label: "Web integration" },
    { Icon: Wallet, value: "$50", label: "Minimum payout" },
  ]
  return (
    <section className="play-hero" aria-labelledby="play-title">
      <div className="front-width play-intro">
        <div className="play-copy">
          <p className="front-kicker"><i /> Rewarded offerwalls</p>
          <h1 id="play-title">Turn play into<br /><span>revenue.</span></h1>
          <p className="play-lead">
            Give your users in-app rewards for playing games, trying apps and taking surveys. Earn money on every approved conversion.
          </p>
          <div className="play-actions">
            <Link className="front-primary" href="/sign-up">Get started free <ArrowRight size={19} /></Link>
            <a href="#demo" className="front-quiet"><Play size={15} fill="currentColor" /> Try the demo</a>
          </div>
          <Link className="play-advertise" href="/advertisers">Advertise on OfferZoro <ArrowUpRight size={16} /></Link>
        </div>
        <RewardArt />
      </div>
      <div className="play-figures">
        <dl className="front-width">
          {metrics.map(({ Icon, value, label }) => (
            <div key={label}>
              <dt><Icon size={25} strokeWidth={1.75} aria-hidden />{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
