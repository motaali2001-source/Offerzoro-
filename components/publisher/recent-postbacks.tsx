import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getRecentPublisherPostbacks } from "@/app/actions/publisher"
import { CheckCircle2, Clock3, XCircle, ExternalLink } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export async function RecentPostbacks() {
  const postbacks = await getRecentPublisherPostbacks()
  const groupedPostbacks = postbacks.reduce<Record<string, typeof postbacks>>((groups, postback) => {
    const date = new Date(postback.sentAt || postback.createdAt)
    const key = date.toISOString().slice(0, 10)
    groups[key] = groups[key] || []
    groups[key].push(postback)
    return groups
  }, {})
  const groupedEntries = Object.entries(groupedPostbacks).sort(([a], [b]) => b.localeCompare(a))
  const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
  const formatTime = (value: string | Date) => new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle className="text-base font-semibold">Delivery activity</CardTitle><CardDescription>Inspect each request sent to your endpoint and the response returned.</CardDescription></div></div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="recent" className="w-full">
          <TabsList>
            <TabsTrigger value="recent">Recent postbacks</TabsTrigger>
            <TabsTrigger value="details">URL details</TabsTrigger>
          </TabsList>
          <TabsContent value="recent" className="mt-4">
            {postbacks.length === 0 ? <p className="rounded-2xl bg-[#F4F9FC] px-4 py-8 text-center text-[13.5px] text-[#546878]">No postbacks yet. Once a conversion is approved, every call to your URL shows up here.</p> : (
              <div className="space-y-6">
                {groupedEntries.map(([dateKey, entries]) => <section key={dateKey}><div className="mb-3 flex items-center gap-3"><div className="h-px flex-1 bg-slate-200" /><h3 className="shrink-0 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{formatDate(dateKey)}</h3><div className="h-px flex-1 bg-slate-200" /></div><div className="space-y-3">{entries.map((postback) => { const status = postback.status || "pending"; const Icon = status === "sent" ? CheckCircle2 : status === "failed" ? XCircle : Clock3; const eventDate = postback.sentAt || postback.createdAt; return <div key={postback.id} className="rounded-2xl bg-[#F4F9FC] p-4 ring-1 ring-[#001F33]/[0.05]"><div className="flex items-start gap-3"><Icon className={`mt-0.5 h-4 w-4 shrink-0 ${status === "sent" ? "text-emerald-600" : status === "failed" ? "text-red-600" : "text-amber-600"}`} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-ink">{postback.offerName || "Offer conversion"}</p><div className="flex items-center gap-2"><span className="text-xs font-medium text-slate-500">{formatTime(eventDate)}</span><Badge variant={status === "sent" ? "success" : status === "failed" ? "destructive" : "warning"} className="capitalize">{status}</Badge></div></div><p className="mt-1 text-xs text-slate-500">${postback.payout || "0.00"} payout · Click ID: {postback.clickId || "—"}</p>{postback.url ? <div className="mt-3 rounded-xl bg-white p-3 ring-1 ring-[#001F33]/[0.05]"><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Resolved postback URL</p><p className="break-all font-mono text-xs leading-5 text-slate-700">{postback.url}</p></div> : <p className="mt-2 text-xs text-slate-400">No resolved URL recorded</p>}{postback.response && <p className="mt-2 truncate text-xs text-slate-500" title={postback.response}>Response: {postback.response}</p>}</div></div></div> })}</div></section>)}
              </div>
            )}
          </TabsContent>
          <TabsContent value="details" className="mt-4 space-y-3">
            {postbacks.length === 0 ? <p className="text-sm text-muted-foreground">No postback URL details yet.</p> : groupedEntries.map(([dateKey, entries]) => <div key={dateKey} className="space-y-3"><div className="flex items-center gap-3"><div className="h-px flex-1 bg-slate-200" /><h3 className="shrink-0 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{formatDate(dateKey)}</h3><div className="h-px flex-1 bg-slate-200" /></div>{entries.map((postback) => <div key={postback.id} className="space-y-2 rounded-2xl bg-[#F4F9FC] p-4 ring-1 ring-[#001F33]/[0.05]">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">{postback.offerName || "Offer conversion"}</p>
                  <Badge variant={postback.status === "sent" ? "success" : postback.status === "failed" ? "destructive" : "warning"} className="capitalize">{postback.status || "pending"}</Badge>
                </div>
                <p className="break-all rounded-md bg-muted p-2 font-mono text-xs text-foreground">{postback.url || "No resolved URL recorded"}</p>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>Click ID: {postback.clickId || "—"}</span>
                  <span>Response: {postback.response || "—"}</span>
                </div>
                {postback.url && <a href={postback.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-700 underline"><ExternalLink className="h-4 w-4" />Open URL</a>}
              </div>
              )}</div>)}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
