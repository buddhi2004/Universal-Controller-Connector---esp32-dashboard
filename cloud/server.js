const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const token=process.env.DEVICE_TOKEN, password=process.env.DASHBOARD_PASSWORD;
if(!token || token.length<24 || !password || password.length<12) throw Error('Set DEVICE_TOKEN (24+ chars) and DASHBOARD_PASSWORD (12+ chars)');
const eq=(a,b)=>{a=Buffer.from(a||'');b=Buffer.from(b);return a.length===b.length&&crypto.timingSafeEqual(a,b)};
let state=null,lastSeen=0,queue=[];
const send=(res,code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const live=()=>Date.now()-lastSeen<15000;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/device/poll'&&req.method==='POST'){
  if(!eq(req.headers.authorization,'Bearer '+token))return send(res,401,{});
  let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(res,413,{})}
  const d=JSON.parse(body);if(!Array.isArray(d.servos)||d.servos.length!==6||![4,6].includes(d.activeServos)||!Array.isArray(d.servoReady)||d.servoReady.length!==6||!d.servoReady.every(x=>typeof x==='boolean')||!d.servos.every(x=>Number.isInteger(x)&&x>=0&&x<=180)||!Array.isArray(d.leds)||d.leds.length!==2||!d.leds.every(x=>x===0||x===1))return send(res,400,{});
  state={servos:d.servos,leds:d.leds,activeServos:d.activeServos,servoReady:d.servoReady};lastSeen=Date.now();const commands=queue.filter(c=>Date.now()-c.time<5000);queue=[];return send(res,200,{commands});
 }
 if(!eq(req.headers.authorization,'Basic '+Buffer.from('admin:'+password).toString('base64'))){res.writeHead(401,{'WWW-Authenticate':'Basic realm="ESP32 dashboard"'});return res.end('Login required')}
 if(u.pathname==='/status'&&req.method==='GET')return send(res,200,{...state,connected:live(),mode:'Cloud remote'});
 if(['/servo','/led'].includes(u.pathname)&&req.method==='POST'){
  if(req.headers['x-controller-command']!=='1')return send(res,403,{});
  if(!live())return send(res,503,{error:'Device offline'});
  const kind=u.pathname.slice(1), id=Number(u.searchParams.get('id')), raw=u.searchParams.get(kind==='servo'?'angle':'state'),value=Number(raw);
  if(raw===null||!Number.isInteger(id)||id<1||id>(kind==='servo'?state.activeServos:2)||!Number.isInteger(value)||value<0||value>(kind==='servo'?180:1))return send(res,400,{});
  if(kind==='servo'&&!state.servoReady[id-1])return send(res,409,{});
  queue=queue.filter(c=>c.kind!==kind||c.id!==id);queue.push({kind,id,value,time:Date.now()});return send(res,202,{queued:true});
 }
 const assets={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/script.js':['script.js','application/javascript']};
 if(req.method==='GET'&&assets[u.pathname]){const [file,type]=assets[u.pathname];res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});return res.end(fs.readFileSync(path.join(__dirname,'..',file)))}
 return send(res,404,{});
 }catch(e){if(!res.headersSent)send(res,400,{error:'Invalid request'});else res.end()}});
server.listen(Number(process.env.PORT||3000),'0.0.0.0');
