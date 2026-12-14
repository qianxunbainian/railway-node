const http=require('http'),net=require('net'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||8080;
const UUID=process.env.UUID||'123e4567-e89b-12d3-a456-426614174000';
const SUB=process.env.SUB_CONTENT||"vless://9ddf2db2-6d8c-4e20-9416-60183147dd8f@railway-node-production-36172889.up.railway.app:443?encryption=none&security=tls&type=ws&host=railway-node-production-36172889.up.railway.app&path=%2Fws-fc8d0416bdc45ff0&sni=railway-node-production-36172889.up.railway.app#%E7%BE%8E%E5%9B%BD%E5%8A%A0%E5%88%A9%E7%A6%8F%E5%B0%BC%E4%BA%9A%E6%9C%BA%E6%88%BF\nvless://9ddf2db2-6d8c-4e20-9416-60183147dd8f@railway-node-production-6024d65b.up.railway.app:443?encryption=none&security=tls&type=ws&host=railway-node-production-6024d65b.up.railway.app&path=%2Fws-fc8d0416bdc45ff0&sni=railway-node-production-6024d65b.up.railway.app#%E6%96%B0%E5%8A%A0%E5%9D%A1%E6%9C%BA%E6%88%BF";
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/plain'});res.end('ok');}
 else if(req.url==='/sub'){res.writeHead(200,{'Content-Type':'text/plain'});res.end(Buffer.from(SUB).toString('base64'));}
 else{res.writeHead(404);res.end('not found');}
});
const wss=new WebSocketServer({noServer:true});
server.on('upgrade',(req,socket,head)=>{
 if(req.url.startsWith('/ws-fc8d0416bdc45ff0')) wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
 else socket.destroy();
});
wss.on('connection',ws=>{
 ws.once('message',msg=>{
  try{
   const buf=Buffer.from(msg);
   if(buf[0]!==0) return ws.close();
   const uuid=[...buf.slice(1,17)].map(b=>b.toString(16).padStart(2,'0')).join('');
   const expected=UUID.replace(/-/g,'');
   let off=17; const addon=buf[off]; off+=1+addon;
   const cmd=buf[off]; off+=1;
   const port=buf.readUInt16BE(off); off+=2;
   const atyp=buf[off]; off+=1; let host='';
   if(atyp===1){host=[...buf.slice(off,off+4)].join('.');off+=4;}
   else if(atyp===2){const len=buf[off];off+=1;host=buf.slice(off,off+len).toString();off+=len;}
   else if(atyp===3){const parts=[];for(let i=0;i<8;i++){parts.push(buf.readUInt16BE(off).toString(16));off+=2;}host=parts.join(':');}
   else return ws.close();
   const payload=buf.slice(off);
   const tcp=net.connect(port,host,()=>{
     ws.send(Buffer.from([0,0]));
     if(payload.length) tcp.write(payload);
     ws.on('message',d=>tcp.write(d));
     tcp.on('data',d=>{if(ws.readyState===1)ws.send(d);});
   });
   tcp.on('error',()=>ws.close()); tcp.on('close',()=>ws.close()); ws.on('close',()=>tcp.destroy());
  }catch(e){ws.close();}
 });
});
server.listen(PORT,()=>console.log('listening',PORT));
