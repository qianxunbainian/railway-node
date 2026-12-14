const http=require('http'),net=require('net'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||8080;
const UUID=process.env.UUID||'123e4567-e89b-12d3-a456-426614174000';
const SUB=process.env.SUB_CONTENT||'';
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/plain'});res.end('ok');}
 else if(req.url==='/sub'){res.writeHead(200,{'Content-Type':'text/plain'});res.end(Buffer.from(SUB).toString('base64'));}
 else{res.writeHead(404);res.end('not found');}
});
const wss=new WebSocketServer({noServer:true});
server.on('upgrade',(req,socket,head)=>{
 if(req.url.startsWith('/ws')) wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
 else socket.destroy();
});
wss.on('connection',ws=>{
 ws.once('message',msg=>{
  try{
   const buf=Buffer.from(msg);
   if(buf[0]!==0) return ws.close();
   const uuid=[...buf.slice(1,17)].map(b=>b.toString(16).padStart(2,'0')).join('');
   const expected=UUID.replace(/-/g,'');
   if(uuid!==expected) return ws.close();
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
