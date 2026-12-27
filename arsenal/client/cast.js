const actors=[kestrel,bryce,field,splice,vell,rill];
const castNames=['Kestrel','Bryce','Field','Splice','Vell','Rill'];
for(const model of [splice,vell,rill]){
  for(let i=0;i<60;i++)if(i===15||i===16||i>=30)model[i]=bryce[i];
}
for(let i=6;i<=26;i++)if(i===6||i===11||i>=17)rill[i]=kestrel[i];
