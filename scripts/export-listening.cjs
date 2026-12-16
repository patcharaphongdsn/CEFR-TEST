'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const code=fs.readFileSync(path.join(root,'bank.js'),'utf8');
const clips=vm.runInNewContext(code+`
  listening.flatMap((entries, level) => entries.map((item, index) => ({
     id: 'L'+level+'-'+index, level, index, title:item[0],
     turns: item[1].includes('Speaker 1:') ? item[1].split('\\n').map(line => {
        const match=line.match(/^Speaker (\\d+): (.*)$/);
        if(!match) throw new Error('Malformed dialogue: '+line);
        return {speaker:Number(match[1]),text:match[2]};
     }) : [{speaker:1,text:item[1]}]
  })))
`,{});
clips.push({id:'sample',level:2,index:0,title:'Audio check',turns:[{speaker:1,text:'Hello! Welcome to the English Placement Lab. I hope you have a wonderful test.'},{speaker:2,text:'Make sure that you can hear both of our voices clearly. Good luck!'}]});
if(clips.length!==31 || new Set(clips.map(x=>x.id)).size!==31) throw new Error('Expected 30 lessons and 1 sample');
console.log(JSON.stringify(clips,null,2));
