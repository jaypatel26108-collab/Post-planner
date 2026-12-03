const http=require("http"),fs=require("fs"),path=require("path");
try{fs.readFileSync(".env","utf8").split("\n").forEach(l=>{const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2]})}catch{}
const PORT=process.env.PORT||3000,KEY=process.env.GEMINI_API_KEY,MODEL=process.env.GEMINI_MODEL||"gemini-3.8-flash";

// Each platform has its OWN structure. Instagram has a caption, YouTube has a description, etc.
const P={
 instagram:{name:"Instagram Reels",fields:["Hook (first line)","Caption","Hashtags","On-screen text (first 2 seconds)","Cover text","Alt text","First comment"],rule:"Instagram has a CAPTION, not a description. The hook must be under 125 characters because the rest folds. 5 to 10 hashtags. Optimise for watch time, saves and shares.",
  times:[["Tue","11:00-13:00","Weekday lunch scroll"],["Wed","19:00-21:00","Evening wind-down"],["Fri","12:00-14:00","Pre-weekend browsing"]],freq:"4 to 5 Reels a week"},
 youtube:{name:"YouTube (long video)",fields:["Title (max 70 chars)","Description","Tags","Thumbnail text (max 4 words)","Chapters template","Pinned comment"],rule:"YouTube uses TITLE and DESCRIPTION. Front-load the keyword. The first 2 lines of the description decide clicks. Put 3 hashtags at the end of the description. Optimise for CTR and average view duration.",
  times:[["Thu","14:00-16:00","Gets indexed before the evening and weekend rush"],["Fri","14:00-16:00","Weekend viewers start browsing"],["Sat","09:00-11:00","Weekend morning viewing"]],freq:"1 to 2 videos a week"},
 shorts:{name:"YouTube Shorts",fields:["Title","Description","Hashtags","On-screen hook"],rule:"Shorts use a short TITLE and a brief description. Include #Shorts. The first second must hook.",
  times:[["Tue","18:00-21:00","Evening mobile viewing"],["Thu","18:00-21:00","Evening mobile viewing"],["Sun","10:00-13:00","Weekend scroll"]],freq:"1 Short a day"},
 tiktok:{name:"TikTok",fields:["Hook (spoken first line)","Caption (under 150 chars)","Hashtags","On-screen text","Sound suggestion"],rule:"TikTok has a short CAPTION. Use 3 to 5 hashtags: one broad, a few niche. Optimise for completion rate and rewatches.",
  times:[["Tue","18:00-21:00","Post-work scroll"],["Wed","19:00-22:00","Peak evening usage"],["Sat","09:00-11:00","Weekend morning"]],freq:"1 to 3 posts a day"},
 linkedin:{name:"LinkedIn",fields:["Hook (first 2 lines)","Post text","Hashtags","First comment","Closing question"],rule:"LinkedIn has a POST with a strong 2-line hook before the see-more fold. Short paragraphs, one takeaway, a question for comments. 3 to 5 hashtags. No external link in the post body; put it in the first comment.",
  times:[["Tue","08:00-10:00","Start-of-day professional browsing"],["Wed","08:00-10:00","Mid-week peak"],["Thu","12:00-13:00","Lunch break"]],freq:"3 to 5 posts a week"},
 x:{name:"X (Twitter)",fields:["Post (under 280 chars)","Thread opener","Hashtags (max 2)"],rule:"X has a POST under 280 characters. Use at most 2 hashtags. Lead with the sharpest claim.",
  times:[["Tue","09:00-11:00","Morning news scroll"],["Wed","09:00-11:00","Morning news scroll"],["Thu","12:00-13:00","Lunch scroll"]],freq:"1 to 3 posts a day"}
};

const STOP=new Set("with from that this your what when have about into using over under they them their".split(" "));
const GEN={instagram:["reels","explore","learnontiktok","tips","howto","explained","viral"],youtube:["tutorial","howto","explained"],shorts:["shorts","tips","howto","explained"],tiktok:["fyp","learnontiktok","tips","howto","viral"],linkedin:["career","learning","growth","tips"],x:["tips","thread"]};
function tagsFor(topic,n,pl){const w=topic.toLowerCase().split(/\W+/).filter(x=>x.length>3&&!STOP.has(x));return[...new Set([...w.slice(0,4),...(GEN[pl]||[])])].slice(0,n)}
function template(a,m){
 const p=P[a.platform],t=a.topic,T=t.charAt(0).toUpperCase()+t.slice(1),tg=tagsFor(a.topic,{instagram:8,youtube:3,shorts:4,tiktok:5,linkedin:4,x:2}[a.platform],a.platform).map(x=>"#"+x).join(" ");
 const v={
  instagram:[`Nobody tells you this about ${a.topic}`,`Nobody tells you this about ${a.topic}.\n\nHere is the simple version so you can use it today.\nSave this and send it to someone who needs it.\n\n${tg}`,tg,a.topic.slice(0,40),T.slice(0,30),`Video about ${a.topic}`,"Which part should I break down next?"],
  youtube:[T.slice(0,70),`${T} explained step by step.\nIn this video you will learn the core idea, the common mistakes and how to apply it.\n\n0:00 Intro\n\nSubscribe for more.\n\n${tg}`,a.topic.split(/\W+/).join(", "),T.split(" ").slice(0,4).join(" "),"0:00 Intro\n0:45 Core idea\n3:00 Example\n6:00 Recap","Which part was most useful? I reply to every comment."],
  shorts:[T.slice(0,60),`${T} in under a minute. ${tg} #Shorts`,tg+" #Shorts","Wait for the end"],
  tiktok:[`Stop scrolling: ${a.topic}`,`${T}. Part 1. ${tg}`,tg,T.slice(0,40),"Use a trending sound in your niche with under 100k videos"],
  linkedin:[`Most people get ${a.topic} wrong.`,`Most people get ${a.topic} wrong.\n\nHere is what actually works:\n\n1. Start with the goal.\n2. Remove the noise.\n3. Repeat weekly.\n\nThe takeaway: small consistent steps beat big rare ones.\n\n${tg}`,tg,"Link and resources are here.","What would you add?"],
  x:[`${T}: the part nobody explains.`,`${T}. A thread.`,tg]
 }[a.platform];
 return v.map((value,i)=>({label:p.fields[i],value}));
}

async function ai(a,m){
 const p=P[a.platform];
 let mi="No file was uploaded; rely on the topic.";
 if(m){const au=m.audio?`Audio analysis (measured in the browser; you cannot hear it): approx tempo ${m.audio.bpm} BPM, loudness ${m.audio.loudnessDb} dBFS, average frequency about ${m.audio.avgFreqHz} Hz. Do not guess lyrics or exact genre with certainty.`:"";
  mi=`Uploaded ${m.kind}: "${m.name}", ${m.duration?m.duration+" seconds, ":""}${m.width?m.width+"x"+m.height+" ("+(m.height>m.width?"vertical":m.width>m.height?"horizontal":"square")+"), ":""}${Math.round(m.size/1024)} KB. ${m.frames&&m.frames.length?"The attached images are frames from it, in order.":""} ${au}`}
 const prompt=`You are a social media strategist. Build a ready-to-post package for ${p.name}.
Platform structure and rules: ${p.rule}
Fields to produce, in this order: ${p.fields.join(" | ")}
${mi}
Post details: goal=${a.goal}; format=${a.format}; audience="${a.audience}"; audience location/timezone=${a.timezone}; tone=${a.tone}; language=${a.language}; creator note="${a.topic||""}".
Base the copy on what is actually in the content. If the file's shape does not suit the platform (for example horizontal video for Reels, or a very long clip for Shorts), say so in the tips.
Base time slots (audience local time) to adapt: ${JSON.stringify(p.times)}. Adjust them for the audience, goal and format, and explain each in under 14 words.
Return ONLY JSON: {"detected":"2 sentences on what the content shows or sounds like","fields":[{"label":"...","value":"..."}],"times":[{"day":"Tue","time":"11:00-13:00","why":"..."}],"tips":["4 to 6 specific, actionable tips"],"score":{"hook":0-10,"clarity":0-10,"notes":"one sentence"}}
Be specific. No fake statistics.`;
 const parts=[];
 ((m&&m.frames)||[]).slice(0,5).forEach(f=>{const mm=/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(f);if(mm)parts.push({inline_data:{mime_type:"image/jpeg",data:mm[1]}})});
 parts.push({text:prompt});
 const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,{method:"POST",signal:AbortSignal.timeout(90000),headers:{"content-type":"application/json","x-goog-api-key":KEY},body:JSON.stringify({contents:[{parts}],generationConfig:{responseMimeType:"application/json"}})});
 if(!r.ok){let msg="";try{msg=(await r.json()).error.message}catch{}
  throw new Error(r.status===404?`Model "${MODEL}" not found. Set GEMINI_MODEL in .env to a current Flash model from ai.google.dev.`:r.status===429?"Gemini free limit reached for now. Wait a minute or try tomorrow.":r.status===400||r.status===403?"Gemini rejected the request. Check GEMINI_API_KEY. "+msg.slice(0,120):"Gemini error "+r.status)}
 const d=await r.json(),t=((((d.candidates||[])[0]||{}).content||{}).parts||[]).map(x=>x.text||"").join("");
 return JSON.parse(t.slice(t.indexOf("{"),t.lastIndexOf("}")+1));
}

async function analyze(a){
 const m=a.media&&typeof a.media==="object"?a.media:null;
 if(!P[a.platform])throw new Error("Choose a platform");
 if(!a.topic&&m&&m.name)a.topic=String(m.name).replace(/\.[^.]+$/,"").replace(/[_-]+/g," ");
 if(!a.topic)throw new Error("Upload a file or add a short note");
 let out,source="template",warning="";
 if(KEY){try{out=await ai(a,m);source="ai"}catch(e){warning=e.message;console.error("AI failed:",e.message)}}
 if(!out){const p=P[a.platform];out={fields:template(a,m),times:p.times.map(([day,time,why])=>({day,time,why})),tips:["Post when your audience is online, then reply to every comment in the first hour.","Make the first second or first line carry the whole promise.","Keep one clear call to action: save, follow, or comment."]}}
 const p=P[a.platform];
 return{...out,platform:p.name,frequency:p.freq,source,warning,timezone:a.timezone};
}

const types={".html":"text/html",".css":"text/css",".js":"text/javascript"};
http.createServer(async(req,res)=>{
 if(req.method==="POST"&&req.url==="/api/analyze"){
  let b="";for await(const c of req){b+=c;if(b.length>9000000)return res.writeHead(413).end()}
  try{const o=await analyze(JSON.parse(b));res.writeHead(200,{"content-type":"application/json"}).end(JSON.stringify(o))}
  catch(e){res.writeHead(400,{"content-type":"application/json"}).end(JSON.stringify({error:e.message}))}
  return;
 }
 const f=path.join(__dirname,"public",req.url==="/"?"index.html":path.normalize(req.url.split("?")[0]).replace(/^(\.\.[\/\\])+/,""));
 if(!f.startsWith(path.join(__dirname,"public")))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end("Not found"):res.writeHead(200,{"content-type":types[path.extname(f)]||"application/octet-stream"}).end(d));
}).listen(PORT,()=>console.log(`Post Planner running at http://localhost:${PORT} (${KEY?"Gemini AI mode, model "+MODEL:"template mode, no GEMINI_API_KEY"})`));
