"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Crosshair, Gamepad2, Globe2, Menu, Search, ShieldCheck, Users, X, Zap } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type Listing = {
  id: string; epic_name: string; region: string; tournament: string; mode: string;
  players_needed: number; pr: number; platform: string; input_type: string;
  role: string; languages: string[]; notes: string | null; created_at: string;
  expires_at: string | null; duration_hours: number | null; discord_username: string | null; owner_id: string;
};
const regions = ["Europe","Middle East","NA East","NA Central","NA West","Brazil","Asia","Oceania"];
const tournaments = ["FNCS","Cash Cup","Ranked Cup","Victory Cup","Scrims","Community Tournament","Other"];


export default function Home() {
  const [listings,setListings] = useState<Listing[]>([]);
  const [loadingListings,setLoadingListings] = useState(true);
  const [onlinePlayers,setOnlinePlayers] = useState(0);
  const [now,setNow] = useState(Date.now());
  const [region,setRegion] = useState("All regions");
  const [tournament,setTournament] = useState("All tournaments");
  const [maxNeed,setMaxNeed] = useState("Any");
  const [minPR,setMinPR] = useState("0");
  const [query,setQuery] = useState("");
  const [modal,setModal] = useState(false);
  const [authMode,setAuthMode] = useState<"signin"|"signup">("signup");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [signupEpic,setSignupEpic] = useState("");
  const [signupDiscord,setSignupDiscord] = useState("");
  const [signupPR,setSignupPR] = useState("0");
  const [signupRegion,setSignupRegion] = useState("Europe");
  const [message,setMessage] = useState("");
  const [user,setUser] = useState<any>(null);
  const [form,setForm] = useState({epic_name:"",region:"Europe",tournament:"FNCS",mode:"Duos",players_needed:"1",pr:"0",platform:"PC",input_type:"Keyboard & Mouse",role:"Any",languages:"English",notes:"",duration_hours:"24"});

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoadingListings(false);
      setMessage("Supabase is not configured. Check the Vercel environment variables.");
      return;
    }

    const client = supabase;
    let active = true;
    const loadListings = async () => {
      setLoadingListings(true);
      const { data, error } = await client
        .from("team_listings")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false });

      if (!active) return;
      if (error) {
        setListings([]);
        setMessage("Could not load listings: " + error.message);
      } else {
        setListings((data ?? []) as Listing[]);
      }
      setLoadingListings(false);
    };

    client.auth.getUser().then(({data,error}) => {
      if (active && !error) setUser(data.user);
    });
    const {data:{subscription}} = client.auth.onAuthStateChange((_event,session)=>setUser(session?.user ?? null));

    loadListings();

    // Refresh every open board when another player inserts, updates or deletes a listing.
    const channel = client
      .channel("public-team-listings")
      .on("postgres_changes", { event: "*", schema: "public", table: "team_listings" }, () => {
        loadListings();
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" && active) {
          setMessage("Live updates are unavailable. Refresh the page to see new listings.");
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
      client.removeChannel(channel);
    };
  },[]);

  // Count authenticated players with a recent heartbeat. The count is public; identities are not.
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const refreshOnlineCount = async () => {
      const { data, error } = await client.rpc("online_players_count");
      if (active && !error) setOnlinePlayers(Number(data ?? 0));
    };
    refreshOnlineCount();
    const countTimer = window.setInterval(refreshOnlineCount, 15000);
    return () => {
      active = false;
      window.clearInterval(countTimer);
    };
  }, []);

  // A signed-in player is online while their heartbeat is newer than 90 seconds.
  useEffect(() => {
    if (!user || !supabase) return;
    const client = supabase;
    const sendHeartbeat = async () => {
      const { error } = await client.from("online_presence").upsert({
        user_id: user.id,
        last_seen: new Date().toISOString()
      });
      if (error) console.error("Could not update online presence:", error.message);
    };
    sendHeartbeat();
    const heartbeatTimer = window.setInterval(sendHeartbeat, 30000);
    return () => window.clearInterval(heartbeatTimer);
  }, [user]);

  const filtered = useMemo(()=>listings.filter(x =>
    (region==="All regions" || x.region===region) &&
    (tournament==="All tournaments" || x.tournament===tournament) &&
    (maxNeed==="Any" || x.players_needed<=Number(maxNeed)) &&
    x.pr>=Number(minPR||0) &&
    (x.epic_name.toLowerCase().includes(query.toLowerCase()) || x.role.toLowerCase().includes(query.toLowerCase())) &&
    (!x.expires_at || new Date(x.expires_at).getTime() > now)
  ),[listings,region,tournament,maxNeed,minPR,query,now]);

  async function authenticate(e:React.FormEvent) {
    e.preventDefault(); setMessage("");
    if (!supabase) {setMessage("Connect Supabase first. See README.md for setup.");return;}
    const result = authMode==="signup"
      ? await supabase.auth.signUp({email,password,options:{data:{epic_name:signupEpic.trim(),discord_username:signupDiscord.trim(),region:signupRegion,pr:Number(signupPR)}}})
      : await supabase.auth.signInWithPassword({email,password});
    if(result.error) setMessage(result.error.message);
    else setMessage(authMode==="signup" ? "Account created successfully! You can now use FIND TEAM FN." : "Signed in successfully.");
  }

  async function createListing(e:React.FormEvent) {
    e.preventDefault(); setMessage("");
    if (!user || !supabase) {setMessage("Please sign in before publishing a listing.");return;}
    if (!form.epic_name.trim()) {setMessage("Epic username is required.");return;}
    const durationHours = Number(form.duration_hours);
    const payload = {...form,players_needed:Number(form.players_needed),pr:Number(form.pr),duration_hours:durationHours,expires_at:new Date(Date.now()+durationHours*60*60*1000).toISOString(),discord_username:user.user_metadata?.discord_username ?? null,languages:form.languages.split(",").map(s=>s.trim()).filter(Boolean),owner_id:user.id,status:"open"};
    const {data,error} = await supabase.from("team_listings").insert(payload).select().single();
    if(error){setMessage(error.message);return;}
    setListings(prev=>[data as Listing,...prev]); setModal(false);
    setMessage("Your listing is live.");
  }

  async function deleteListing(item: Listing) {
    if (!user || !supabase || item.owner_id !== user.id) return;
    if (!window.confirm("Are you sure you want to delete this listing? This cannot be undone.")) return;
    const { error } = await supabase.from("team_listings").delete().eq("id", item.id).eq("owner_id", user.id).select("id").single();
    if (error) { setMessage(error.code === "PGRST116" ? "Listing not found or you do not have permission to delete it." : error.message); return; }
    setListings(prev => prev.filter(listing => listing.id !== item.id));
    setMessage("Your listing has been deleted.");
  }

  async function signOut(){await supabase?.auth.signOut();setUser(null);}
  const selectClass = "field";
  return <main>
    <nav className="nav wrap">
      <a className="brand" href="#"><span className="brand-mark"><Crosshair size={21}/></span><span>FIND TEAM <b>FN</b></span></a>
      <div className="nav-links"><a href="#find">Find players</a><a href="#how">How it works</a><a href="#community">Community</a></div>
      <div className="nav-actions">{user ? <><span className="signed">Signed in</span><button className="btn ghost small" onClick={signOut}>Sign out</button></> : <button className="btn ghost small" onClick={()=>{setAuthMode("signin");setModal(true)}}>Log in</button>}<button className="btn primary small" onClick={()=>{setModal(true);setAuthMode(user?"signup":"signup")}}>Post a listing <ArrowUpRight size={15}/></button></div>
      <button className="mobile-menu" aria-label="Menu"><Menu/></button>
    </nav>

    <div className="online-banner wrap"><span className="online-red-dot"/><strong>LIVE NOW</strong><span>{onlinePlayers} PLAYERS ONLINE</span></div>

    <section className="hero wrap">
      <div className="hero-copy">
        <div className="eyebrow"><span className="live-dot"/> THE FORTNITE LFG PLATFORM</div>
        <h1>YOUR NEXT<br/><em>TEAMMATE</em><br/>IS OUT THERE.</h1>
        <p className="hero-sub">Find competitive Fortnite players who match your region, tournament, playstyle and PR. Build your squad. Compete together.</p>
        <div className="hero-ctas"><a className="btn primary" href="#find">Find your team <ArrowUpRight size={17}/></a><button className="btn outline" onClick={()=>{setAuthMode("signup");setModal(true)}}>Create player profile</button></div>
        <div className="hero-proof"><span>Built for players. Ready for competition.</span></div>
      </div>
      <div className="hero-art">
        <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
        <div className="crosshair-art"><Crosshair size={170} strokeWidth={0.7}/></div>
        <div className="floating-card card-top"><span className="mini-label">MATCH FOUND</span><b>92% COMPATIBLE</b><small>EU · FNCS · 1,850 PR</small></div>
        <div className="floating-card card-bottom"><span className="status-pill"><i/> OPEN TO TEAM UP</span><b>DUO SEARCH ACTIVE</b><small>Looking for 1 teammate</small></div>
        <div className="hero-tag">FN / 001</div>
      </div>
    </section>

    <section className="stats wrap"><div><b>01</b><span>One place to find teammates</span></div><div><b>08</b><span>Competitive regions</span></div><div><b>∞</b><span>Squad combinations</span></div><div><b>100%</b><span>Player-first matching</span></div></section>

    <section id="find" className="find-section wrap">
      <div className="section-head"><div><div className="eyebrow">THE LFG BOARD</div><h2>FIND YOUR <em>FIT.</em></h2><p>Browse players and squads looking for their next teammate.</p></div><button className="btn primary" onClick={()=>{setModal(true);setAuthMode("signup")}}>+ Post a listing</button></div>
      <div className="filters">
        <label className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Epic name or role..."/></label>
        <select className={selectClass} value={region} onChange={e=>setRegion(e.target.value)}><option>All regions</option>{regions.map(x=><option key={x}>{x}</option>)}</select>
        <select className={selectClass} value={tournament} onChange={e=>setTournament(e.target.value)}><option>All tournaments</option>{tournaments.map(x=><option key={x}>{x}</option>)}</select>
        <select className={selectClass} value={maxNeed} onChange={e=>setMaxNeed(e.target.value)}><option value="Any">Any team size</option><option value="1">Needs 1 player</option><option value="2">Needs up to 2</option><option value="3">Needs up to 3</option></select>
        <select className={selectClass} value={minPR} onChange={e=>setMinPR(e.target.value)}><option value="0">Any PR</option><option value="100">100+ PR</option><option value="500">500+ PR</option><option value="1000">1,000+ PR</option><option value="2500">2,500+ PR</option><option value="5000">5,000+ PR</option></select>
      </div>
      <div className="results-line"><span><b>{filtered.length}</b> OPEN LISTINGS</span><span className="sort-label">SORTED BY NEWEST</span></div>
      {loadingListings ? <div className="empty"><p>Loading live listings...</p></div> : <div className="listing-grid">{filtered.map(item=><article className="listing" key={item.id}>
        <div className="listing-top"><span className="game-icon"><Gamepad2 size={19}/></span><span className="open-label"><i/> OPEN</span></div>
        <div className="listing-title"><h3>{item.epic_name}</h3><span className="pr-badge">{item.pr.toLocaleString()} PR</span></div>
        <div className="tags"><span>{item.region}</span><span>{item.tournament}</span><span>{item.mode}</span></div>
        <div className="listing-meta"><div><small>LOOKING FOR</small><b>{item.players_needed} {item.players_needed===1?"PLAYER":"PLAYERS"}</b></div><div><small>PLAYSTYLE</small><b>{item.role}</b></div></div>
        <div className="listing-meta second"><div><small>PLATFORM</small><b>{item.platform}</b></div><div><small>INPUT</small><b>{item.input_type}</b></div></div>
        {item.discord_username && <div className="listing-time">DISCORD: <b>{item.discord_username}</b></div>}
        <div className="listing-time">Posted: {new Date(item.created_at).toLocaleString()}{item.expires_at && <> · Expires: {new Date(item.expires_at).toLocaleString()}</>}</div>
        {item.notes && <p className="listing-note">{item.notes}</p>}
        <button className="btn connect" onClick={()=>{navigator.clipboard?.writeText(item.epic_name);setMessage("Epic username copied: "+item.epic_name)}}>Copy Epic username <ArrowUpRight size={15}/></button>\n        {user && item.owner_id === user.id && <button className="btn delete-listing" onClick={()=>deleteListing(item)}><X size={14}/> Delete my listing</button>}
      </article>)}</div>}
      {!loadingListings && filtered.length===0 && <div className="empty"><Users size={30}/><h3>No matching listings yet</h3><p>Try widening your filters or be the first to post a listing.</p><button className="btn primary" onClick={()=>setModal(true)}>Post a listing</button></div>}
    
    </section>

    <section id="how" className="how wrap"><div className="eyebrow">SIMPLE. DIRECT. COMPETITIVE.</div><h2>FROM SOLO QUEUE<br/>TO <em>SQUAD READY.</em></h2><div className="steps"><div><span>01</span><ShieldCheck/><h3>Create your profile</h3><p>Register, add your Epic username and competitive details. Your Epic name helps teammates add you in-game.</p></div><div><span>02</span><Search/><h3>Find your match</h3><p>Filter by region, tournament, PR range, platform, input and the number of players needed.</p></div><div><span>03</span><Zap/><h3>Connect & compete</h3><p>Copy an Epic username, connect with the player and build your team for the next tournament.</p></div></div></section>

    <section id="community" className="bottom-cta wrap"><div><div className="eyebrow">YOUR TEAM STARTS HERE</div><h2>STOP SEARCHING.<br/><em>START COMPETING.</em></h2><p>Make your next teammate one click away.</p></div><button className="btn primary" onClick={()=>{setAuthMode("signup");setModal(true)}}>Join FIND TEAM FN <ArrowUpRight/></button></section>
    <footer className="footer wrap"><a className="brand" href="#"><span className="brand-mark"><Crosshair size={18}/></span><span>FIND TEAM <b>FN</b></span></a><div className="footer-social"><strong>FOLLOW OUR COMMUNITY</strong><a className="social-link youtube-link" href="https://www.youtube.com/@smax3141" target="_blank" rel="noopener noreferrer"><span className="social-icon">▶</span><span><b>YOUTUBE</b><small>@smax3141</small></span><ArrowUpRight size={16}/></a><a className="social-link x-link" href="https://x.com/FnSmax23182" target="_blank" rel="noopener noreferrer"><span className="social-icon">𝕏</span><span><b>FOLLOW ON X</b><small>@FnSmax23182</small></span><ArrowUpRight size={16}/></a></div><span>Independent community platform. Not affiliated with Epic Games.</span><span>© 2026 FIND TEAM FN</span></footer>

    {message && <div className="toast" role="status">{message}<button onClick={()=>setMessage("")}><X size={15}/></button></div>}
    {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><div className="modal">
      <button className="modal-close" onClick={()=>setModal(false)}><X/></button>
      {!user ? <><div className="eyebrow">PLAYER ACCESS</div><h2>{authMode==="signup"?"CREATE YOUR ACCOUNT":"WELCOME BACK"}</h2><p className="modal-desc">Sign in or create an account to publish your player listing.</p>
        <form onSubmit={authenticate} className="form-stack">{authMode==="signup" && <><label>Epic Games username *<input required maxLength={32} value={signupEpic} onChange={e=>setSignupEpic(e.target.value)} placeholder="Your exact in-game Epic name"/></label><label>Discord username *<input required maxLength={40} value={signupDiscord} onChange={e=>setSignupDiscord(e.target.value)} placeholder="Your Discord username"/></label><label>Power Ranking (PR) *<input type="number" min="0" max="100000" required value={signupPR} onChange={e=>setSignupPR(e.target.value)} placeholder="Enter your PR"/></label><label>Primary region<select value={signupRegion} onChange={e=>setSignupRegion(e.target.value)}>{regions.map(x=><option key={x}>{x}</option>)}</select></label></>}<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><button className="btn primary full">{authMode==="signup"?"Create account":"Log in"}</button></form>
        <button className="switch-mode" onClick={()=>setAuthMode(authMode==="signup"?"signin":"signup")}>{authMode==="signup"?"Already registered? Log in":"New here? Create an account"}</button>
        {!isSupabaseConfigured && <p className="setup-warning">Demo preview: connect Supabase to activate real registration and publishing.</p>}
      </> : <><div className="eyebrow">CREATE A LISTING</div><h2>FIND YOUR <em>TEAM.</em></h2><p className="modal-desc">Your Epic username and self-reported PR are required to create your player account.</p>
        <form onSubmit={createListing} className="form-stack">
          <label>Epic Games username *<input required maxLength={32} value={form.epic_name} onChange={e=>setForm({...form,epic_name:e.target.value})} placeholder="Your exact Epic display name"/></label>
          <div className="two-fields"><label>Region<select value={form.region} onChange={e=>setForm({...form,region:e.target.value})}>{regions.map(x=><option key={x}>{x}</option>)}</select></label><label>Tournament<select value={form.tournament} onChange={e=>setForm({...form,tournament:e.target.value})}>{tournaments.map(x=><option key={x}>{x}</option>)}</select></label></div>
          <div className="two-fields"><label>Format<select value={form.mode} onChange={e=>setForm({...form,mode:e.target.value})}><option>Duos</option><option>Trios</option><option>Squads</option><option>Flexible</option></select></label><label>Players needed<select value={form.players_needed} onChange={e=>setForm({...form,players_needed:e.target.value})}><option value="1">1 player</option><option value="2">2 players</option><option value="3">3 players</option></select></label></div>
          <label>Ad duration<select value={form.duration_hours} onChange={e=>setForm({...form,duration_hours:e.target.value})}><option value="1">1 hour</option><option value="6">6 hours</option><option value="12">12 hours</option><option value="24">24 hours</option><option value="48">48 hours</option><option value="72">72 hours (3 days)</option></select></label>
          <div className="two-fields"><label>PR (Power Ranking)<input type="number" min="0" max="100000" value={form.pr} onChange={e=>setForm({...form,pr:e.target.value})}/></label><label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option>Any</option><option>IGL</option><option>Fragger</option><option>Support</option><option>Flex</option></select></label></div>
          <div className="two-fields"><label>Platform<select value={form.platform} onChange={e=>setForm({...form,platform:e.target.value})}><option>PC</option><option>PlayStation</option><option>Xbox</option><option>Switch</option></select></label><label>Input<select value={form.input_type} onChange={e=>setForm({...form,input_type:e.target.value})}><option>Keyboard & Mouse</option><option>Controller</option></select></label></div>
          <label>Languages<input value={form.languages} onChange={e=>setForm({...form,languages:e.target.value})} placeholder="English, Arabic"/></label>
          <label>About your team (optional)<textarea rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Availability, goals, playstyle..."/></label>
          <button className="btn primary full">Publish listing <ArrowUpRight size={16}/></button>
        </form>
      </>}
    </div></div>}
  </main>;
}
