// Presentation layer. Regulatory content, scope and dates belong to the application.
window.navigatorViews=(()=>{
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const button=(text,cls='btn btn-ghost btn-sm')=>{
    const el=node('button',cls,text);el.type='button';return el;
  };
  const modes={MAP:'Regulatory landscape',DISTIL:'Obligations & filings',EXECUTE:'Applications & drafting'};
  const longDate=date=>date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  // Only the dated, shipped consultation records get this presentation.
  const consultationIds=new Set(['rec-cp-code-group-2026','rec-cp-resolution-2026','rec-cp-ai-2026','rec-cp-pspi-2026']);
  // The BMA has answered this consultation; the final instruments are still to be confirmed.
  const respondedIds=new Set(['rec-cp-code-group-2026']);
  const proposalLabel=e=>respondedIds.has(e.id)?'BMA response issued · Confirm final instrument':'Consultation · Proposal';
  const proposal=e=>e&&!e.imported&&consultationIds.has(e.id);
  const commentNote=()=>node('span','proposal-note','Comment dates are excluded from the filing calendar. Check the latest official position.');
  let observer;
  function report(root,context){
    observer?.disconnect();
    const {inputs}=context,head=root.querySelector('.rhead'),nav=root.querySelector('.report-contents');
    if(!head||!nav)return;
    const label=entityLabel(),period=inputs.fye?'FYE '+longDate(new Date(inputs.fye+'T00:00:00')):'Year-end not supplied';
    head.firstElementChild.prepend(node('p','overline',modes[inputs.mode]));
    head.lastElementChild.classList.add('report-tools');
    const rail=node('aside','rail no-print'),body=node('div','reading'),layout=node('div','report-layout');
    const toggle=button('Report contents','contents-toggle');
    nav.id='reportLinks';toggle.setAttribute('aria-controls',nav.id);
    const compact=matchMedia('(max-width:1099px)');
    const expanded=open=>toggle.setAttribute('aria-expanded',String(open));
    expanded(false);
    toggle.onclick=()=>expanded(toggle.getAttribute('aria-expanded')!=='true');
    rail.append(node('span','rail-label','Report contents'),node('strong','rail-entity',label),node('span','rail-period',period),toggle,nav);
    while(head.nextSibling)body.append(head.nextSibling);
    layout.append(rail,body);head.after(layout);
    if(inputs.mode==='DISTIL')filingViews(body,context,label,period);
    if(inputs.mode==='EXECUTE')draft(body);
    if(inputs.mode==='MAP'){
      const changes=body.querySelector('#selectedChanges');
      if(changes){
        const recent=scoped('framework').filter(e=>e.data?.role==='recent');
        changes.querySelectorAll('tbody tr').forEach((row,i)=>{
          const entry=recent[i];
          if(proposal(entry)){
            row.classList.add('proposal');
            row.cells[0].prepend(node('span','proposal-tag',proposalLabel(entry)));
            row.cells[2].append(commentNote());
          }
        });
      }
    }
    const links=[...nav.querySelectorAll('a')],targets=links.map(a=>root.querySelector(a.hash));
    const mark=i=>links.forEach((a,k)=>{
      if(k===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    });
    links.forEach((a,i)=>{
      const target=targets[i];if(!target)return;
      target.tabIndex=-1;
      if(target.parentElement.id==='selectedChanges')a.textContent=a.textContent.split(' (')[0];
      a.addEventListener('click',()=>{
        if(compact.matches)expanded(false);
        target.focus({preventScroll:true});mark(i);
        requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
      });
    });
    rail.onkeydown=e=>{if(e.key==='Escape'&&compact.matches){expanded(false);toggle.focus()}};
    mark(0);
    if('IntersectionObserver' in window){
      observer=new IntersectionObserver(()=>{
        if(!root.offsetWidth)return;
        const index=targets.findLastIndex(t=>t&&t.getBoundingClientRect().top<=innerHeight*.4);
        mark(Math.max(0,index));
      },{rootMargin:'0px 0px -60% 0px'});
      targets.filter(Boolean).forEach(t=>observer.observe(t));
    }
  }
  function filingViews(body,{inputs,filings},label,period){
    const card=body.querySelector('.filing-card'),wrap=card?.querySelector('.table-scroll');
    if(!wrap)return;
    const plan=calendarPlan(inputs,filings),dated=plan.filter(x=>x.date).sort((a,b)=>a.date-b.date);
    const other=plan.filter(x=>!x.date);
    const bar=node('div','view-bar'),group=node('div','switcher no-print');
    const table=button('Table',''),timeline=button('Timeline',''),list=node('div','timeline no-print');
    group.setAttribute('role','group');group.setAttribute('aria-label','Filing view');
    group.append(table,timeline);bar.append(node('strong','period',label+' · '+period),group);
    wrap.before(bar);wrap.after(list);
    function select(showList){
      wrap.classList.toggle('screen-off',showList);list.hidden=!showList;
      table.setAttribute('aria-pressed',String(!showList));timeline.setAttribute('aria-pressed',String(showList));
    }
    table.onclick=()=>select(false);timeline.onclick=()=>select(true);select(false);
    list.append(node('p','notice-line',dated.length?dated.length+' estimated '+(dated.length===1?'date':'dates')+' included in the calendar export. Confirm each before use.':'No estimated dates qualify for calendar export.'));
    function item({entry,date,reason}){
      const row=node('article','filing-item'),when=node('div','when'),content=node('div','entry-body');
      row.dataset.entry=entry.id;
      if(date){row.dataset.date=icsDate(date);when.append(node('strong','',longDate(date)),node('small','','Estimated'))}
      else when.append(node('strong','','Date withheld'));
      content.append(node('h4','',entry.data.name),node('p','',entry.data.freq));
      if(!date)content.append(node('p','reason',reason));
      const detail=node('details',''),source=node('div','');
      detail.append(node('summary','','Requirement and conditions'),node('p','',entry.text));
      source.innerHTML=BADGE[entry.verification]+srcPill(entry)+'<span class="prov">'+esc(entry.citation||'')+'</span>'+revMeta(entry);
      content.append(source,detail);row.append(when,content);list.append(row);
    }
    dated.forEach(item);
    if(other.length)list.append(node('h4','overline','Separate review · Excluded from export'));
    other.forEach(item);
  }
  function draft(body){
    const paper=body.querySelector('pre.tpl');if(!paper)return;
    const tools=node('div','draft-actions no-print'),copy=paper.nextElementSibling;
    const print=button('Print report'),edit=button('Edit assessment');
    print.onclick=()=>window.print();edit.onclick=()=>editAssessment();
    tools.append(copy,edit,print);paper.before(tools);
    paper.setAttribute('aria-label','Draft correspondence');paper.tabIndex=0;
  }
  function filters(label,facets,apply){
    const group=node('div','filters no-print'),query=node('input','query'),count=node('p','matches'),clear=button('Clear filters');
    count.setAttribute('role','status');
    query.type='search';query.placeholder=label;query.setAttribute('aria-label',label);
    group.append(query);
    const selects=facets.map(([name,options])=>{
      const select=node('select','');select.setAttribute('aria-label',name);
      select.add(new Option('All '+name,''));
      for(const [key,text] of options)select.add(new Option(text,key));
      group.append(select);return select;
    });
    function update(){
      const words=query.value.toLowerCase().trim().split(/\s+/);
      const n=apply(s=>words.every(w=>s.toLowerCase().includes(w)),...selects.map(s=>s.value));
      count.textContent=n===0?'No matches. Try a different search or clear the filters.':n+' '+(n===1?'result':'results');
    }
    clear.onclick=()=>{query.value='';selects.forEach(s=>s.value='');update();query.focus()};
    group.append(clear,count);query.oninput=update;selects.forEach(s=>s.onchange=update);
    update();return group;
  }
  function saved(root,records){
    const table=root.querySelector('table');if(!table)return;
    const rows=[...table.tBodies[0].rows];
    const terms=rows.map((row,i)=>{
      const record=records[i],mode=record.inputs.mode;
      row.cells[3].textContent=modes[mode]||mode;
      const period=record.inputs.fye;
      if(period)row.cells[2].append(node('small','saved-period','FYE '+longDate(new Date(period+'T00:00:00'))));
      return [mode,period,...[...row.cells].slice(0,-1).map(c=>c.textContent)].join(' ');
    });
    const group=filters('Search entity, date or preparer',[['report types',Object.entries(modes)]],(matches,mode)=>{
      let count=0;rows.forEach((r,i)=>{
        r.hidden=!(matches(terms[i])&&(!mode||records[i].inputs.mode===mode));
        if(!r.hidden)count++;
      });return count;
    });
    table.closest('.card').prepend(group);
  }
  function library(root,kb){
    const browse=node('section','card browse'),admin=node('details','admin'),head=root.querySelector('.rhead');
    const caption=node('summary','','Manage local updates and recovery');
    admin.append(caption);while(head.nextSibling)admin.append(head.nextSibling);
    root.append(browse,admin);
    const topics={framework:'Framework',filing:'Filing',governance:'Governance',focus:'Focus area',task:'Application',consequence:'Consequences'};
    const entities=Object.fromEntries([...document.querySelectorAll('#entityType option')].map(o=>[o.value,o.textContent]));
    function scopeName(k){return KB.insurerClasses[k]||KB.dabaClasses[k]||entities[k]||(k==='*'?'All entities':k)}
    const scopes=[...new Set(kb.entries.flatMap(e=>e.entity_scope))].filter(k=>k!=='*').map(k=>[k,scopeName(k)]).sort((a,b)=>a[1].localeCompare(b[1]));
    const sources=[...new Set(kb.entries.map(e=>e.source.type))].sort().map(k=>[k,k.replaceAll('-',' ')]);
    const list=node('div','library-list');
    const items=kb.entries.map(e=>{
      const title=[e.data.name,e.data.instrument,e.data.title,e.data.label,e.citation].find(x=>typeof x==='string'&&x.trim())||e.text.split('. ')[0].slice(0,110);
      const scope=e.entity_scope.map(scopeName).join(' · ');
      const search=[title,e.id,e.text,e.citation,e.topic,e.source.name,scope,e.last_reviewed,e.verification,...(e.sources||[]).map(s=>s.name)].join(' ');
      return {e,title,scope,search};
    });
    function render({e,title,scope}){
      const row=node('details','library-row'),summary=node('summary',''),info=node('div','entry-body');
      const meta=node('span','row-meta',topics[e.topic]+' · Reviewed '+fmtD(e.last_reviewed)+(e.imported?' · User-supplied local content':''));
      const badges=node('span','');badges.innerHTML=BADGE[e.verification]+srcPill(e);
      if(e.review_due<new Date().toISOString().slice(0,10))badges.append(node('span','badge b-ver','Review overdue'));
      if(proposal(e))badges.append(node('span','proposal-tag',proposalLabel(e)));
      const name=node('span','row-name',title);name.append(meta);
      summary.append(name,badges);
      info.append(node('p','scope-line',scope),node('p','',e.text));
      if(proposal(e))info.append(node('p','',e.data.effective),commentNote());
      if(e.citation)info.append(node('p','',e.citation));
      const source=node('div','');source.innerHTML=revMeta(e);info.append(source);
      row.append(summary,info);return row;
    }
    const group=filters('Search topics, entries and sources',[
      ['topics',Object.entries(topics)],['entities and classes',scopes],['statuses',Object.keys(BADGE).map(s=>[s,s[0].toUpperCase()+s.slice(1)])],['source types',sources]
    ],(matches,topic,scope,status,source)=>{
      const found=items.filter(({e,search})=>(!topic||topic===e.topic)&&(!scope||e.entity_scope.includes(scope)||e.entity_scope.includes('*'))&&(!status||e.verification===status)&&(!source||source===e.source.type)&&matches(search));
      list.replaceChildren(...found.map(render));return found.length;
    });
    const manage=button('Manage local updates');
    manage.onclick=()=>{admin.open=true;caption.focus();caption.scrollIntoView({block:'center'})};
    head.append(manage);
    browse.append(node('h3','','Browse entries'),node('p','notice-line','These are reference entries. Search and scope filters do not assess eligibility. Use an assessment to review conditions and dates.'),group,list);
    if(kb.overlay||storageMessage||migrationNotice)admin.open=true;
  }
  return {report,saved,library};
})();
