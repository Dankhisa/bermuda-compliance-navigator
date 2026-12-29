// Run with: node tests/regression.test.cjs (also supports node --test)
// No dependencies. Tests execute shipped logic in an isolated VM with inert DOM stubs.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const source=fs.readFileSync(path.join(root,'kb.js'),'utf8')+'\n'+[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
function fixture({blocked=false}={}){
  const values=new Map(),elements=new Map();
  const element=id=>{
    if(!elements.has(id))elements.set(id,{id,value:'',innerHTML:'',textContent:'',classList:{toggle(){},add(){},remove(){}},setAttribute(){},removeAttribute(){},querySelector(){return null;},querySelectorAll(){return [];},focus(){},append(){},appendChild(){},replaceChildren(){},addEventListener(){}});
    return elements.get(id);
  };
  const ctx=vm.createContext({URL,TextEncoder,Blob,console,localStorage:{getItem:key=>{if(blocked)throw Error('blocked');return values.get(key)??null;},setItem:(key,value)=>{if(blocked)throw Error('quota');values.set(key,value);},removeItem:key=>values.delete(key)},document:{getElementById:element,querySelectorAll:()=>[],createElement:()=>element(Math.random()),createTextNode:text=>text},window:{scrollTo(){}},confirm:()=>true,setTimeout(){},navigator:{}});
  vm.runInContext("const RealDate=Date; Date=class extends RealDate {constructor(...args){super(...(args.length?args:['2026-09-16T12:00:00Z']));} static now(){return new RealDate('2026-09-16T12:00:00Z').getTime();}}",ctx);
  vm.runInContext(source,ctx);
  const run=expression=>vm.runInContext(expression,ctx);
  const data=expression=>JSON.parse(JSON.stringify(run(expression)));
  return {run,data,values,elements,element};
}
test('wizard preserves a newly selected modification request before rebuilding options',()=>{
 const f=fixture();
 f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'EXECUTE',task:'extension',facts:{},focus:[]})");
 f.element('entityType').value='insurer';f.element('entityClass').value='classE';
 f.element('taskType').value='modification';f.run('toStep(3)');
 assert.equal(f.run('state.task'),'modification');
 assert.ok(!f.run('relevantFacts()').includes('filingType'));
 f.run('renderResults(true)');assert.match(f.element('results').innerHTML,/Task: Exemption \/ modification request/);
 assert.ok(!f.element('results').innerHTML.includes('Filing selection:'));
});

test('all 166 shipped entries pass the import schema',()=>{
  const f=fixture();assert.equal(f.run('KB.entries.length'),166);assert.deepEqual(f.data('validateFragment(JSON.stringify(KB.entries)).errors'),[]);
});
test('the 161 original entries match their pinned, owner-approved fingerprints',()=>{
  // 2.4.0 baseline was 2694e7586ca47be93b620c045e1f6774355ab915bcfade97ee00a15cbab3dab9. On 25 September 2026 the owner approved
  // (SBA decision T3) corrections to focus-cap-4 and conseq-sba-unapproved only; the other 159 original entries stay pinned separately.
  // On 9 October 2026 the owner approved NAV-20261005-01: conseq-extension-cap wording was softened (title, one text sentence, one row), so it joins the
  // excluded ids below. The remaining 158 original entries are byte-identical to 2.10.0: their subset hash 6ddecace... was computed from both git commit 3c62699 and the edited kb.js and matched.
  // Only the all-161 (was ff075125...) and all-162 (was 2251345a...) pins were re-recorded, for that one entry plus the owner-approved ALS Bill note.
  // On 9 October 2026 (after 2.11.0) the owner approved P1-P5: summary-commercial (EU 2016/309 citation), filing-annual-fee (s.14(2) note),
  // task-extension (Submit Portal step) and conseq-escalation (retitled, dated) joined the excluded ids. The remaining 154 original entries
  // hash to e625d842... from both commit 951c4e9 and the edited kb.js. all-161 was 115ab1b2..., all-162 was 49411777....
  // On 27 October 2026 the owner approved P6 (ALS Act status; rec-bill-insurance-als-2026 sits outside the 161) and P8 (focus-aml-2 badge to verify).
  // focus-aml-2 joined the excluded ids; the remaining 153 original entries hash to 8bc4f3ea... from both 951c4e9 and the edited kb.js.
  // all-161 was 5df00a48... (P1-P5), all-162 was a6302aa9....
  // 27 October 2026: owner approved option B; horizon entry rec-cp-ai-2026 added (outside the 161 originals). The all-entries pin
  // (now 163) moved from ad661813... to e7332833...; the 161 and 153 pins are unchanged.
  // Pre-publication QA (27 October 2026): ALS assent wording (GN0854/2026) and AI tense-neutral wording; all-entries pin e7332833... -> c42da2c3....
  // 2 November 2026: owner accepted NAV-20261102-03 (conseq-extension-cap, already excluded): the second practitioner tip and the third row
  // no longer describe the BMA's use of its powers. The 153 untouched originals still hash to 8bc4f3ea... from 8fdba7b and the edited kb.js;
  // all-161 f5f2646d... -> 4d47c224..., all-entries (163) c42da2c3... -> 8b703a91....
  // 2 November 2026: owner accepted NAV-20261102-04 (rec-cp-ai-2026, outside the 161): badge to verify and the closed comment period;
  // the 161 and 153 pins are unchanged; all-entries (163) c42da2c3... -> 0ee3162f....
  // Release 2.11.2 combines both: all-entries (163) c42da2c3... -> db93bee7....
  // 2 November 2026: owner accepted NAV-20261102-01 (D1-D3): filing-als-cde and conseq-late-filing gain the s.17AA and s.18A text and join the
  // excluded ids. The remaining 151 original entries hash to 900c0fe7... from both 8fdba7b and the edited kb.js;
  // all-161 f5f2646d... -> 29e10a8b..., all-entries (163) c42da2c3... -> 7af89b10....
  // Release 2.11.2 combines all three: all-161 f5f2646d... -> 9f150bec..., all-entries (163) c42da2c3... -> 7c336b7f....
  // 25 November 2026: owner approved R-IA-01, R-IA-02, R-IA-03, R-IA-04, R-IA-05; conseq-controller, task-newlicence, conseq-false-info, conseq-msm-breach join(s) the excluded ids. The remaining 147 originals hash to f0f8c9e3... from both a41a2c4 and the edited kb.js; all-161 9f150bec... -> 7b434f4e..., all-entries 7c336b7f... -> d65f342b....
  // 2.12.0 (8 December 2026): owner-approved CI-2026-0001/-0003 (two new entries outside the 161), rec-cp-ai-2026 re-date, NAV-20261130-01 (Act source label on 36 entries), NAV-20261130-02, NAV-20261123-01 and NAV-20261116-05; changed originals join the excluded ids. Remaining originals hash to 5efa3ec1... from both 6c63797 and the edited kb.js; all-161 -> a5f36492..., all-entries (165) -> f755b24b....
  // 2.12.0 (8 December 2026, owner-approved January renewals re-verified against primary sources; review dates only plus evidence notes): conseq-dividends, rec-fees2026, filing-intermediary-fee, filing-daba-fee, filing-investment-fee, filing-fundadmin-fee, filing-trust-fee, filing-bank-fee, filing-msb-fee, filing-csp-fee, summary-intermediary, summary-daba, summary-investment, summary-fundadmin, summary-trust, summary-bank, summary-msb, summary-csp, conseq-sector-generic join(s) the excluded ids. Remaining 100 originals hash to 581f065a... from both 6c63797 and the edited kb.js; all-161 -> 73fc86f0..., all-entries (165) -> d88599ca....
  // 2.12.0 (8 December 2026, owner-approved REVIEW-2026-1208-BMAACT, rec-bma-act-consult updated to the 2025:31 enactment): rec-bma-act-consult join(s) the excluded ids. Remaining 99 originals hash to 2479968c... from both 6c63797 and the edited kb.js; all-161 -> ef112a63..., all-entries (165) -> ca601e98....
  const f=fixture();
  const hash=list=>crypto.createHash('sha256').update(JSON.stringify(list)).digest('hex');
  const original=f.data("KB.entries.filter(e=>!['rec-bill-insurance-als-2026','rec-cp-ai-2026','rec-gn-sac-2026','rec-gn-tokenisation-2026','rec-bma-amendment-act-2026'].includes(e.id))");
  assert.equal(original.length,161);
  assert.equal(hash(original.filter(e=>!['focus-cap-4','conseq-sba-unapproved','conseq-extension-cap','summary-commercial','filing-annual-fee','task-extension','conseq-escalation','focus-aml-2','filing-als-cde','conseq-late-filing','conseq-controller','task-newlicence','conseq-false-info','conseq-msm-breach','summary-limited','summary-special','fw-insurance-act','fw-group-supervision','rec-iaa2025','filing-sfs-sfr-4m','filing-gaap-4m','filing-actuarial','filing-sfs-sfr-6m','filing-capital-limited','filing-cyber-event','filing-solvency-breach-notice','gov-outsourcing','gov-principal-rep','focus-gov-3','focus-cap-1','focus-cap-2','focus-cyber-1','focus-cyber-2','focus-out-3','task-modification','task-controller','task-approvedperson','conseq-ecr-breach','conseq-principal-rep','conseq-cyber','conseq-unregistered','filing-intermediary-sfr','conseq-dividends','rec-fees2026','filing-intermediary-fee','filing-daba-fee','filing-investment-fee','filing-fundadmin-fee','filing-trust-fee','filing-bank-fee','filing-msb-fee','filing-csp-fee','summary-intermediary','summary-daba','summary-investment','summary-fundadmin','summary-trust','summary-bank','summary-msb','summary-csp','conseq-sector-generic','rec-bma-act-consult','focus-conduct-2','rec-cp-code-group-2026','rec-cp-resolution-2026','rec-cde2025','conseq-annual-fee','gov-key-person-pcc'].includes(e.id))),'c01d34f75a3167c51292231bd417501a65e74f0169b5417ca4c6064cac4118d3');
  assert.equal(hash(original),'04def90b3b3c52be3bb06678bfc2ad4f42f68fdce5f531ea074495b3a5e7ea1c');
});
test('no knowledge-base entry states a legal conclusion in the tool own voice (NAV-20261005-01 and NAV-20261102-03 wording lint)',()=>{
  const f=fixture();
  const text=JSON.stringify(f.data('KB.entries'));
  for(const phrase of [/what the law (actually )?says/i,/has no power/i,/the law says/i,/discretion lies in/i,/on the table/i,/automatically met/i,/treated very differently/i,/typically scales/i])assert.ok(!phrase.test(text),'banned phrase present: '+phrase);
  const e=f.data("KB.entries.find(e=>e.id==='conseq-extension-cap')");
  assert.equal(e.data.title,'Filing-extension limit — the s.17(4) cap');
  assert.match(e.text,/This tool has not identified a provision allowing further time beyond that; confirm the position with the BMA or Bermuda counsel/);
  assert.match(e.data.rows[0].consequence,/confirm whether any other route applies/);
  assert.equal(e.data.rows[2].consequence,'Weekly late fees under s.18A continue; inspector, direction and civil-penalty provisions may be engaged.');
  assert.equal(e.data.practice[1].t,"If it becomes clear the capped date cannot be met, tell the supervisor before it passes and propose a remediation path; take Bermuda counsel's advice on the options that remain.");
});
test('the ALS entry keeps its dated evidence trail (9 and 27 October, 2 November 2026)',()=>{
  const f=fixture();
  const e=f.data("KB.entries.find(e=>e.id==='rec-bill-insurance-als-2026')");
  assert.equal(e.last_reviewed,'2026-11-02');assert.equal(e.review_due,'2027-03-16');assert.equal(e.legal_review,'pending');
  assert.match(e.evidence_note,/2 November 2026 \(owner-approved NAV-20261102-01, D3; scheduled review\)/);
  assert.match(e.evidence_note,/re-read on 9 October 2026/);assert.match(e.evidence_note,/27 October 2026 \(owner-approved P6\)/);
  assert.match(e.evidence_note,/byte-identical to the tabled text/);
});
test('review-status wording says the content is not legally reviewed and never implies a review is under way',()=>{
  const html=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.match(html,/The knowledge base has not been reviewed by a lawyer or by the BMA\./);
  assert.match(html,/Not legally reviewed\./);
  assert.match(html,/Illustrative content, not legally reviewed; not for operational reliance\./);
  assert.match(html,/has not been reviewed by a lawyer or by the BMA, and no external legal sign-off is claimed/);
  assert.ok(!/pending legal review/i.test(html),'old wording must not remain in index.html');
});
test('owner-approved P1-P5 corrections (9 October 2026) are present and guarded',()=>{
  const f=fixture(),E=id=>f.data(`KB.entries.find(e=>e.id==='${id}')`);
  const sc=E('summary-commercial');
  assert.match(sc.text,/equivalent to Solvency II from 1 January 2016 \(Commission Delegated Decision \(EU\) 2016\/309; captives and special purpose insurers excluded\)/);
  assert.ok(!/Solvency II–equivalent\)/.test(sc.text));assert.match(sc.citation,/2016\/309/);
  const fee=E('filing-annual-fee');
  assert.match(fee.text,/timing is set by s\.14\(2\) of the Insurance Act 1978; the amounts follow the 2026 fee schedule/);assert.equal(fee.verification,'verify');
  assert.equal(E('conseq-annual-fee').verification,'established');
  assert.match(JSON.stringify(E('task-extension')),/notice of 6 July 2026 says insurance group and commercial insurer regulatory filings go through the Submit Portal/);
  const esc=E('conseq-escalation');
  assert.ok(!/How the BMA escalates in practice/.test(esc.text));assert.match(esc.text,/^Published BMA enforcement principles and outcomes:/);
  assert.match(esc.text,/when researched on 2 July 2026/);
  const html=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.ok(!html.includes('BMA Website ↗'),'nav link removed');
  assert.match(html,/Bermuda Monetary Authority website \(external; this tool is not affiliated with the BMA\)/);
});
test('owner-approved P8 and P9 (27 October 2026): AML focus badge and footer release date',()=>{
  const f=fixture();
  assert.equal(f.data("KB.entries.find(e=>e.id==='focus-aml-2').verification"),'verify');
  const html=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  const m=html.match(/<time id="kbUpdated" datetime="(\d{4}-\d{2}-\d{2})">/);
  assert.ok(m,'footer time element present');
  assert.equal(m[1],f.run('KB.release_date'),'static footer date must equal KB.release_date');
  assert.ok(!html.includes('27 September 2026</time>'));
});
test('the unapproved-controller row cites s.32(1)(d) and s.30I and says the Court orders a sale (R-IA-01)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='conseq-controller')");
  assert.equal(e.citation,'Insurance Act 1978, ss.30D–30I');
  const r=e.data.rows.find(r=>r.breach==='Unapproved controller in place');
  assert.equal(r.provision,'s.32(1)(d); s.30I');assert.match(r.consequence,/directions to the insurer; where a notice of objection applies/);assert.match(r.consequence,/the Court may order their sale on its application$/);
});
test('the breach-of-the-Act directions row cites s.32(1)(b) (R-IA-02)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='conseq-late-filing')");
  const r=e.data.rows.find(r=>r.breach.startsWith('Breach of the Act / Rules'));assert.equal(r.provision,'s.32(1)(b), (2)');
});
test('the registration task attributes the solvency test to s.6 and keeps s.5 for the minimum criteria (R-IA-03)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='task-newlicence')");
  assert.equal(e.citation,'Insurance Act 1978, ss.4–6');assert.match(e.text,/minimum criteria are fulfilled \(s\.5\)/);assert.match(e.text,/\(s\.6\(1\) and \(4\)\)/);assert.match(e.text,/\(s\.6\(1A\) and \(5\)\)/);
  assert.ok(!/on registration \(s\.5\)/.test(JSON.stringify(e)));assert.match(e.data.template,/Explain how sections 5 and 6 and/);
});
test('the false-information cancellation row cites both the insurer and intermediary provisions (R-IA-04)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='conseq-false-info')");
  const r=e.data.rows.find(r=>r.consequence==='Ground for cancellation of registration');assert.equal(r.provision,'s.41(1)(b) (insurers); s.42(1)(b) (intermediaries)');
});
test('the sustained-solvency-breach row includes the s.35 winding-up petition provision (R-IA-05)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='conseq-msm-breach')");
  const r=e.data.rows.find(r=>r.breach==='Sustained breach');assert.equal(r.provision,'ss.32, 30, 35, 41');
});
test('the 2026 guidance-note horizon entries are sourced, labelled guidance and scoped to their sectors (CI-2026-0001, CI-2026-0003)',()=>{
  const f=fixture();
  const g1=f.data("KB.entries.find(e=>e.id==='rec-gn-sac-2026')"),g2=f.data("KB.entries.find(e=>e.id==='rec-gn-tokenisation-2026')");
  assert.deepEqual(g1.entity_scope,['class1','class2','class3','class3a','class3b','class4']);assert.equal(g1.data.role,'recent');assert.equal(g1.verification,'verify');assert.equal(g1.rule,undefined);
  assert.match(g1.text,/takes effect on 1 January 2027 and applies to financial years commencing on or after that date/);assert.match(g1.text,/This is guidance, not a statute/);assert.match(g1.text,/not an automatic exemption/);
  assert.deepEqual(g2.entity_scope,['daba','investment','fundadmin','bank']);
  assert.equal(g1.source.url,'https://www.bma.bm/viewPDF/documents/2026-09-23-16-44-05-Guidance-Note---General-Business-Insurers-with-Segregated-Accounts-and-Separate-Accounts.pdf');assert.equal(g2.source.url,'https://www.bma.bm/viewPDF/documents/2026-11-17-09-38-42-Guidance-Note-Guidance-for-Entities-Engaged-with-Tokenisation-Activities.pdf');assert.match(g2.text,/creates no new statutory or regulatory obligations/);assert.equal(g2.rule,undefined);
  for(const [type,cls,show,hide] of [['insurer','class3','Segregated Accounts and Separate Accounts (September 2026)','Tokenisation Activities'],['insurer','class3a','Segregated Accounts and Separate Accounts (September 2026)','Tokenisation Activities'],['daba','classF','Tokenisation Activities','Segregated Accounts and Separate Accounts (September 2026)']]){
    f.run(`Object.assign(state,{entityType:'${type}',entityClass:'${cls}',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    const out=f.element('results').innerHTML;assert.ok(out.includes(show),type+' '+cls+' shows');assert.ok(!out.includes(hide),type+' '+cls+' hides');
  }
  for(const cls of ['classE','classC']){f.run(`Object.assign(state,{entityType:'insurer',entityClass:'${cls}',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);assert.ok(!f.element('results').innerHTML.includes('Segregated Accounts and Separate Accounts (September 2026)'),cls);}
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'class3',mode:'DISTIL',task:'',focus:[],facts:{}});renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('Segregated Accounts and Separate Accounts (September 2026)'),'not in the obligations report');
});
test('2027 submissions distinguish historical 2026 fees from the amount that requires confirmation',()=>{
  const f=fixture();
  profile(f,'classE',{filingType:'statutory',applicationDate:'2027-01-01'},'EXECUTE','extension');f.run('renderResults(true)');
  const fee=f.data('extensionFee()');assert.match(fee.t,/^2026 FEES — historical reference only/);assert.match(fee.t,/\$2,500 per month/);assert.equal(fee.ver,'verify');
  const out=f.element('results').innerHTML;assert.ok(out.includes('applicable 2027 amount and commencement'));assert.ok(!out.includes('FEE YEAR NOT SUPPORTED'));
  profile(f,'classE',{filingType:'statutory',applicationDate:'2026-12-31'},'EXECUTE','extension');f.run('renderResults(true)');
  assert.ok(!f.element('results').innerHTML.includes('2026 FEES —'));assert.ok(!f.data('extensionFee()').t.startsWith('2026 FEES'));
  profile(f,'classE',{filingType:'statutory',applicationDate:'2028-01-01'},'EXECUTE','extension');f.run('renderResults(true)');
  assert.ok(f.element('results').innerHTML.includes('FEE YEAR NOT SUPPORTED'));
});
test('on a 2027 clock the fee note follows the breach trigger on consequence cards (NAV-20261221-02)',()=>{
  const f=fixture(),note='2026 FEES — historical reference only';
  f.run("Date=class extends RealDate {constructor(...args){super(...(args.length?args:['2027-01-04T12:00:00Z']));} static now(){return new RealDate('2027-01-04T12:00:00Z').getTime();}}");
  assert.equal(f.run('appDate({facts:{}})'),'2027-01-04');
  const ids=f.data("KB.entries.filter(e=>e.topic==='consequence'&&e.fee_year===2026).map(e=>e.id)");assert.equal(ids.length,4);
  for(const cls of ['classE','class3a','class1']){
    profile(f,cls);f.run('renderResults(true)');const out=f.element('results').innerHTML;
    assert.ok(!/Breach trigger:<\/b>\s*2026 FEES/.test(out),cls+' card starts with its trigger');
    assert.ok(!/Breach trigger:<\/b>(?:(?!<\/p>)[\s\S])*Breach trigger:/.test(out),cls+' label is not repeated');
    for(const id of ids){
      const [before,after,ver]=f.data(`(()=>{const e=KB.entries.find(e=>e.id==='${id}'),p=presentationEntry(e);return [e.text,p.text,p.verification]})()`);
      assert.ok(after.startsWith(before),id+' keeps its trigger first');assert.ok(after.indexOf(note)>=before.length,id+' keeps the fee note');
      assert.equal(after.split(note).length,2,id+' shows the note once');assert.equal(ver,'verify',id);
    }
  }
  const filing=f.data("presentationEntry(KB.entries.find(e=>e.id==='filing-annual-fee')).text");assert.ok(filing.startsWith(note),'other fee entries still lead with the note');
});
test('accepted review findings for 2.12.0: tip wording, Act source label, s.8A follow-on duties, ALS note (NAV-20261130-01/-02, NAV-20261123-01, NAV-20261116-05)',()=>{
  const f=fixture(),text=JSON.stringify(f.data('KB.entries'));
  assert.ok(!text.includes('(No. 2) Act 2025, effective 7 Jan 2026'));assert.ok(!text.includes('current through the Insurance Amendment (No. 2) Act 2025'));
  assert.ok(text.includes('Insurance Act 1978 (bermudalaws.bm consolidation retrieved 9 October 2026, including the Insurance Amendment Act 2026 (2026:35))'));
  const lf=f.data("KB.entries.find(e=>e.id==='conseq-late-filing')");assert.ok(!/treated very differently|typically scales|awareness is expected/.test(JSON.stringify(lf)));
  const pr=f.data("KB.entries.find(e=>e.id==='gov-principal-rep')");assert.match(pr.text,/within 45 days of notifying a significant loss under s\.8A\(2\)\(f\)/);assert.match(pr.text,/\(s\.8A\(2b\)\)/);assert.match(pr.text,/no event-driven deadline is calculated here/);assert.equal(pr.last_reviewed,'2026-07-02');
  assert.ok(!/\/\.\.\.\s*\|/.test(require('fs').readFileSync(require('path').join(__dirname,'..','SOURCES.md'),'utf8')),'SOURCES.md has an elided URL');
  const als=f.data("KB.entries.find(e=>e.id==='rec-bill-insurance-als-2026')");assert.ok(!als.evidence_note.includes('review_due 13 November 2026'));
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'DISTIL',task:'',focus:[],facts:{}});renderResults(true)");
  assert.ok(f.element('results').innerHTML.includes('within 45 days of notifying a significant loss'));
});
test('CI actions are pinned to full commit SHAs and Dependabot proposes updates (NAV-20261116-01)',()=>{
  const fs=require('fs'),p=require('path'),w=fs.readFileSync(p.join(__dirname,'..','.github','workflows','tests.yml'),'utf8');
  const uses=[...w.matchAll(/uses:\s*(\S+)/g)].map(m=>m[1]);assert.equal(uses.length,2);
  for(const u of uses)assert.match(u,/^actions\/(checkout|setup-node)@[0-9a-f]{40}$/,u);
  assert.match(w,/persist-credentials: false/);assert.match(w,/permissions:\s+contents: read/);
  const d=fs.readFileSync(p.join(__dirname,'..','.github','dependabot.yml'),'utf8');assert.match(d,/package-ecosystem: github-actions/);assert.match(d,/interval: weekly/);
});
test('the AI consultation horizon entry is a sourced proposal shown in the overview for every entity type only',()=>{
  const f=fixture();
  const e=f.data("KB.entries.find(e=>e.id==='rec-cp-ai-2026')");
  assert.equal(e.entity_scope.length,22);assert.equal(e.data.role,'recent');assert.equal(e.topic,'framework');
  assert.match(e.text,/for which the comment period closed on 30 October 2026/);assert.ok(!/comment deadline/i.test(e.text));assert.match(e.text,/This is a proposal, not law/);
  assert.equal(e.verification,'verify');assert.match(e.data.effective,/^Comment period closed 30 October 2026 — proposal only/);
  assert.match(e.text,/no routine pre-approval of AI systems/);assert.match(e.text,/no final guidance had been identified on 8 December 2026\./);
  assert.equal(e.last_reviewed,'2026-12-08');assert.equal(e.review_due,'2027-03-15');assert.ok(!/in owner review \(Gate 2\)/.test(e.evidence_note));
  assert.match(e.source.url,/^https:\/\/cdn\.bma\.bm\/documents\/2026-08-14-/);assert.equal(e.rule,undefined);
  for(const [type,cls] of [['insurer','class1'],['insurer','classE'],['bank',''],['daba','classF']]){
    f.run(`Object.assign(state,{entityType:'${type}',entityClass:'${cls}',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    assert.match(f.element('results').innerHTML,/Proposed Guidance Note on the responsible use of AI \(consultation\)/,type+' '+cls);
  }
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'DISTIL',task:'',focus:[],facts:{}});renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('responsible use of AI'));
});
test('owner-approved SBA entry corrections cite Schedule XXVI and drop the non-long-term scope',()=>{
  const f=fixture();
  const focus=f.data("KB.entries.find(e=>e.id==='focus-cap-4')"),conseq=f.data("KB.entries.find(e=>e.id==='conseq-sba-unapproved')");
  assert.equal(focus.verification,'established');assert.match(focus.citation,/Sch\. XXVI paras 28–30/);assert.match(focus.text,/distinct from an internal capital model/);
  assert.deepEqual(conseq.entity_scope,['classC','classD','classE']);assert.equal(conseq.verification,'verify');assert.match(conseq.data.rows[0].provision,/para/);
  for(const e of [focus,conseq])assert.equal(e.source.type,'bma-primary');
  assert.deepEqual(f.data('validateFragment(JSON.stringify(KB.entries)).errors'),[]);
});
test('pilot profiles have source-backed claims and primary support for legal cells',()=>{
  const f=fixture();
  assert.equal(f.run('KB.version'),'2.12.1');assert.equal(f.run('KB.app_version'),'2.12.1');
  const errors=f.data(`(()=>{const errors=[],sources=KB.class_profile_sources,claim=(c,legal=false)=>{
    if(!c||typeof c.text!=='string'||!c.text||!Array.isArray(c.sources)||!c.sources.length||!c.pin)errors.push('incomplete claim');
    else for(const id of c.sources){const s=sources[id];if(!s||!s.url||!s.retrieved||![1,2,3,4].includes(s.tier))errors.push('source '+id);}
    if(legal&&!c.sources.some(id=>['law','rule'].includes(sources[id]?.kind)))errors.push('legal claim without primary source');
  };
  for(const [id,p] of Object.entries(KB.class_profiles)){
    if(!Object.hasOwn(KB.insurerClasses,id)||p.legal_review!=='pending')errors.push('invalid profile '+id);
    for(const key of ['at_a_glance','official_rationale','industry_view','qualification','footprint','misconceptions'])for(const c of p[key])claim(c,key==='qualification');
    for(const c of p.timeline)claim(c);
  }
  for(const row of KB.class_profile_comparison.rows)for(const id of KB.class_profile_comparison.classes)claim(row.cells[id],row.legal);
  for(const c of KB.class_profile_comparison.class3a_context)claim(c);
  return errors;})()`);
  assert.deepEqual(errors,[]);
});
test('pilot profiles stay in overview, show the approved SPI audit wording without a pending-review sign, and escape data',()=>{
  const f=fixture();
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'spi',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  let result=f.element('results').innerHTML;
  assert.match(result,/Class background \(context, not requirements\)/);
  assert.match(result,/Restricted SPI: GAAP financial statements included in the Statutory Financial Return are unaudited under SPI Rules 2020, r\.7\(3\)\(b\)/);
  assert.match(result,/Confirm the interaction and any case-specific modification with Bermuda counsel or the BMA/);
  assert.ok(!result.includes('not legally reviewed'));
  assert.match(result,/Confirm applicability with the BMA and your advisers/);
  assert.match(result,/Conflicting sources/);
  assert.match(result,/Class 3A context, not an alternative route/);assert.match(result,/retrieved 2026-09-24/);
  assert.match(result,/rel="noopener noreferrer"/);
  f.run("state.mode='DISTIL';renderResults(true)");result=f.element('results').innerHTML;
  assert.ok(!result.includes('Restricted SPI: GAAP financial statements'));assert.match(result,/Class background is available in the regulatory landscape overview/);
  f.run("state.mode='EXECUTE';renderResults(true)");result=f.element('results').innerHTML;
  assert.ok(!result.includes('Restricted SPI: GAAP financial statements'));assert.match(result,/Class background is available in the regulatory landscape overview/);
  f.run("KB.class_profiles.spi.at_a_glance[0].text='<img src=x onerror=alert(1)>';KB.class_profiles.spi.at_a_glance[0].pin='<svg onload=alert(1)>';state.mode='MAP';renderResults(true)");
  result=f.element('results').innerHTML;assert.match(result,/&lt;img/);assert.match(result,/&lt;svg/);assert.ok(!result.includes('<img'));assert.ok(!result.includes('<svg'));
});
test('Class E background separates the Act and BMA descriptions without deciding a registration class',()=>{
  const f=fixture();
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  let result=f.element('results').innerHTML;
  assert.match(result,/Class background \(context, not requirements\)/);
  assert.match(result,/section 4EF/);
  assert.match(result,/registrable as Class C, D or E/);
  assert.match(result,/The BMA&#39;s licensing summary and 2025 Annual Report describe E more simply/);
  assert.match(result,/The BMA determines an insurer&#39;s registration class/);
  assert.ok(!result.includes('exactly $500 million'));
  assert.match(result,/Conflicting sources/);
  f.run("state.mode='DISTIL';renderResults(true)");result=f.element('results').innerHTML;
  assert.ok(!result.includes('The BMA&#39;s licensing summary and 2025 Annual Report describe E more simply'));
});
test('non-insurer selections show sector coverage limits without cross-sector inference',()=>{
  const f=fixture();
  f.run("Object.assign(state,{entityType:'msb',entityClass:'',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  let result=f.element('results').innerHTML;
  assert.match(result,/Money service business background/);
  assert.match(result,/general public/);
  assert.match(result,/owner\/legal-resolved/);
  assert.match(result,/At a glance/);
  assert.match(result,/Limits of current information/);
  f.run("Object.assign(state,{entityType:'bank',entityClass:'',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  result=f.element('results').innerHTML;
  assert.match(result,/Banking and deposit-taking background/);
  assert.match(result,/restricted-banking licences/);
  assert.match(result,/At a glance/);
  assert.ok(!result.includes('Illustrative content, not legally reviewed'));
});
test('every selectable class and entity type has an overview background section',()=>{
  const f=fixture();
  const insurerIds=f.data('Object.keys(KB.insurerClasses)');
  for(const id of insurerIds){
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:${JSON.stringify(id)},mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    assert.match(f.element('results').innerHTML,/id="classBackground"/,id);
  }
  const nonInsurerIds=f.data('KB.scopeGroups.nonInsurers');
  for(const id of nonInsurerIds){
    if(id==='daba'){
      for(const licence of f.data('Object.keys(KB.dabaClasses)')){
        f.run(`Object.assign(state,{entityType:'daba',entityClass:${JSON.stringify(licence)},mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
        assert.match(f.element('results').innerHTML,/id="entityBackground"/,`daba/${licence}`);
      }
    } else {
      f.run(`Object.assign(state,{entityType:${JSON.stringify(id)},entityClass:'',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
      assert.match(f.element('results').innerHTML,/id="entityBackground"/,id);
    }
  }
});
test('all shipped context claims retain source metadata and citation pins',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],sources=KB.class_profile_sources;const check=(label,c)=>{if(!c||typeof c.text!=='string'||!c.text||!c.pin||!Array.isArray(c.sources)||!c.sources.length)errors.push(label+' incomplete');else for(const id of c.sources){const s=sources[id];if(!s||!s.url||!s.retrieved||![1,2,3,4].includes(s.tier))errors.push(label+' source '+id);}};for(const [id,p] of Object.entries(KB.class_profile_context||{})){if(Array.isArray(p.claims))p.claims.forEach((c,i)=>check(id+'.'+i,c));}for(const [id,p] of Object.entries(KB.entity_profile_context||{})){if(Array.isArray(p.claims))p.claims.forEach((c,i)=>check(id+'.'+i,c));else for(const [sub,q] of Object.entries(p||{}))if(Array.isArray(q.claims))q.claims.forEach((c,i)=>check(id+'.'+sub+'.'+i,c));}return errors;})()`);
  assert.deepEqual(errors,[]);
});
test('expanded insurer backgrounds cover every non-pilot class with primary-law qualification and source-backed context',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],sources=KB.class_profile_sources,ids=Object.keys(KB.insurerClasses).filter(id=>!KB.class_profiles[id]);const claim=(c,label,legal)=>{if(!c?.text||!c.pin||!Array.isArray(c.sources)||!c.sources.length){errors.push(label+' incomplete');return;}for(const sid of c.sources){const s=sources[sid];if(!s||!s.url||!s.retrieved||![1,2,3,4].includes(s.tier))errors.push(label+' source '+sid);}if(legal&&!c.sources.some(sid=>sources[sid]?.kind==='law'))errors.push(label+' without law');};for(const c of KB.class_profile_shared_history||[])claim(c,'shared history',false);for(const id of ids){const p=KB.class_profile_details[id];if(!p){errors.push(id+' missing');continue;}for(const key of ['glance','history','purpose','qualification','distinctions','footprint'])if(!Array.isArray(p[key])||!p[key].length)errors.push(id+' '+key+' missing');for(const [key,claims] of Object.entries(p)){if(key==='meta'||key==='subcategories')continue;if(key==='developments'){if(!Array.isArray(claims)||!claims.length||claims.some(x=>!KB.entries.some(e=>e.id===x)))errors.push(id+' developments invalid');continue;}for(const c of claims)claim(c,id+' '+key,key==='qualification');}}return errors;})()`);
  assert.deepEqual(errors,[]);
  for(const id of ['class1','class2','class3','class3a','class3b','class4','classA','classB','classC','classD','classE','iigb']){
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:${JSON.stringify(id)},mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    const result=f.element('results').innerHTML;
    for(const heading of ['Origin and history','Shared class-system timeline','Why the class exists','What qualifies an entity','How it differs from neighbouring classes','Market footprint','Sources for this profile'])assert.ok(result.includes(heading),id+' '+heading);
    f.run("state.mode='DISTIL';renderResults(true)");assert.ok(!f.element('results').innerHTML.includes('Origin and history'),id+' obligations leakage');
    assert.match(f.element('results').innerHTML,/Class background is available in the regulatory landscape overview/);
  }
  f.run("KB.class_profile_details.class1.history[0].text='<img src=x onerror=alert(1)>';state.entityClass='class1';state.mode='MAP';renderResults(true)");
  assert.match(f.element('results').innerHTML,/&lt;img/);assert.ok(!f.element('results').innerHTML.includes('<img'));
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.class_profile_details.class1.history[0].text+=' changed';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
});
test('IIGB footprint discloses both BMA 2025 figures without claiming a live count',()=>{
  const f=fixture();
  const claims=f.data('KB.class_profile_details.iigb.footprint');
  assert.equal(claims.length,1);
  assert.deepEqual(claims[0].sources,['bma_2025']);
  assert.match(claims[0].pin,/pp\.38, 66/);
  assert.match(claims[0].text,/eight IIGB licences/);
  assert.match(claims[0].text,/seven fully licensed IIGB entities/);
  assert.match(claims[0].text,/report does not reconcile the figures/);
  assert.match(claims[0].text,/Possible mechanisms in general, not BMA findings/);
  assert.match(claims[0].text,/run-off treatment, different data-compilation cutoffs, or active-business versus registered-entity counts/);
  assert.doesNotMatch(claims[0].text,/publication lag/);
  assert.match(claims[0].text,/Neither figure is a live register count/);
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'iigb',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  const overview=f.element('results').innerHTML;
  assert.match(overview,/Market footprint/);
  assert.match(overview,/seven fully licensed IIGB entities/);
  assert.match(overview,/pp\.38, 66/);
  assert.match(overview,/BMA Annual Report 2025/);
  f.run("state.mode='DISTIL';renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('seven fully licensed IIGB entities'));
  f.run("state.mode='EXECUTE';state.task='newlicence';renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('seven fully licensed IIGB entities'));
});
test('the shared timeline is shown once per overview and is protected by fingerprint and import boundaries',()=>{
  const f=fixture();
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'class3b',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  const html=f.element('results').innerHTML;
  assert.equal((html.match(/Shared class-system timeline/g)||[]).length,1);
  assert.match(html,/29 April 1995/);assert.match(html,/5 August 2019/);
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.class_profile_shared_history[0].text+=' changed';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
  assert.equal(f.run("validateFragment(JSON.stringify({entries:[],class_profile_shared_history:KB.class_profile_shared_history})).ok"),false);
  f.run("state.mode='EXECUTE';state.task='newlicence';renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('Shared class-system timeline'));
});
test('the ALS entry reports the passed Insurance Amendment Act 2026 in the C/D/E overview horizon only, with assent unconfirmed and no derived date',()=>{
  // Owner decision 27 October 2026 (P6) supersedes the 2.7.x "proposal only" wording: the Act passed both chambers in September 2026.
  const f=fixture();
  const e=f.data("KB.entries.find(e=>e.id==='rec-bill-insurance-als-2026')");
  assert.deepEqual(e.entity_scope,['classC','classD','classE']);
  assert.equal(e.topic,'framework');assert.equal(e.data.role,'recent');assert.equal(e.verification,'verify');
  assert.match(e.text,/passed the House of Assembly on 25 September 2026 and the Senate on 28 September 2026/);
  assert.match(e.text,/notice of assents \(GN0854\/2026, published 1 October 2026\) records the Governor's assent on 1 October 2026/);
  assert.match(e.text,/already required by BR 123\/2025/);
  assert.ok(!/proposes a new Insurance Act section 17AA|not treated here as an operative requirement/.test(e.text));
  assert.equal(e.source.type,'legislation');assert.match(e.source.url,/^https:\/\/parliament\.bm\/admin\/uploads\/bill\//);
  assert.equal(e.rule,undefined);assert.equal(e.review_due,'2027-03-16');
  assert.match(e.text,/The Insurance Act 1978 as consolidated on bermudalaws\.bm shows section 17AA and the section 18A changes as made by this Act \(2026:35\)/);assert.ok(!/In the text Parliament publishes/.test(e.text));
  for(const id of ['classC','classD','classE']){
    assert.ok(f.data(`KB.class_profile_details.${id}.developments`).includes(e.id));
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:'${id}',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    const overview=f.element('results').innerHTML;
    assert.match(overview,/Insurance Amendment Act 2026 \(asset and liability statement, s\.17AA\)/);
    assert.match(overview,/Passed both chambers 25 and 28 September 2026/);
    assert.ok(!overview.includes('Proposed Insurance Act asset-and-liability-statement amendment'),'old proposal heading gone (other consultations may still say Proposal only)');
    f.run("state.mode='DISTIL';renderResults(true)");
    assert.ok(!f.element('results').innerHTML.includes('inserts Insurance Act section 17AA'));
    f.run("state.mode='EXECUTE';state.task='newlicence';renderResults(true)");
    assert.ok(!f.element('results').innerHTML.includes('inserts Insurance Act section 17AA'));
  }
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'class3b',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('inserts Insurance Act section 17AA'));
});
test('the C/D/E obligations report carries s.17AA and the s.18A effects; Class 3A does not (NAV-20261102-01)',()=>{
  const f=fixture();
  for(const cls of ['classC','classE']){
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:'${cls}',mode:'DISTIL',task:'',focus:[],facts:{}});renderResults(true)`);
    const out=f.element('results').innerHTML;
    assert.match(out,/Insurance Act section 17AA, added by the Insurance Amendment Act 2026/,cls);
    assert.match(out,/s\.18A\(1\)\(c\) and \(5\)\(e\)/,cls);
    assert.ok(!out.includes('inserts Insurance Act section 17AA'),cls+': the overview-only Act entry stays out');
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:'${cls}',mode:'EXECUTE',task:'extension',focus:[],facts:{}});renderResults(true)`);
    assert.match(f.element('results').innerHTML,/Asset and liability statement not filed by its filing date/,cls+' extension row');
  }
  for(const [mode,task] of [['DISTIL',''],['EXECUTE','extension']]){
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:'class3a',mode:'${mode}',task:'${task}',focus:[],facts:{}});renderResults(true)`);
    const out=f.element('results').innerHTML;
    assert.ok(!out.includes('17AA')&&!out.includes('Asset and liability statement not filed'),'class3a '+mode);
  }
  assert.match(f.data("KB.entries.find(e=>e.id==='filing-als-cde')").data.date_note,/^Not computed/);
  assert.equal(f.run("deadlineFor(KB.entries.find(e=>e.id==='filing-als-cde')).date"),null);
  const row=f.data("KB.entries.find(e=>e.id==='conseq-late-filing')").data.rows.find(r=>/^Asset and liability statement/.test(r.breach));
  assert.deepEqual(row.scope,['classC','classD','classE']);assert.equal(row.ver,'verify');
});
test('dated market observations and combined studies are not presented as single-class legal requirements',()=>{
  const f=fixture();
  for(const [id,phrase] of [['class1','51% of Class 1 short-tail gross written premium'],['class2','39% of Class 2 short-tail gross written premium'],['class3','89% of SAC/ISAC premium'],['classA','73% of Class A assets'],['classB','65% of Class B assets'],['class3b','Classes 3B and 4 together'],['class4','Classes 3B and 4 together'],['classC','Classes C, D and E together'],['classD','Classes C, D and E together'],['classE','Classes C, D and E together']]){
    f.run(`Object.assign(state,{entityType:'insurer',entityClass:${JSON.stringify(id)},mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)`);
    assert.ok(f.element('results').innerHTML.includes(phrase),id);
  }
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classC',mode:'DISTIL',task:'',focus:[],facts:{}});renderResults(true)");
  assert.ok(!f.element('results').innerHTML.includes('Classes C, D and E together'));
});
test('expanded profiles escape claims and cite the Class E conflict as attributed descriptions',()=>{
  const f=fixture();
  f.run("KB.class_profile_details.classE.distinctions[0].text='<svg onload=alert(1)>';KB.class_profile_details.classE.distinctions[0].pin='<img src=x>';Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  const html=f.element('results').innerHTML;
  assert.match(html,/&lt;svg/);assert.match(html,/&lt;img/);
  assert.ok(!html.includes('<svg'));assert.ok(!html.includes('<img'));
  assert.match(html,/Official commentary/);assert.match(html,/BMA guidance/);assert.match(html,/Conflicting sources/);
});
test('profile review date and local profile imports remain visibly pending',()=>{
  const f=fixture();
  f.run("KB.class_profiles.spi.researched_on='2025-01-01';KB.class_profiles.spi.review_due='2026-01-01';Object.assign(state,{entityType:'insurer',entityClass:'spi',mode:'MAP',task:'',focus:[],facts:{}});renderResults(true)");
  assert.match(f.element('results').innerHTML,/Review overdue/);
  const raw=f.run("JSON.stringify({entries:[],class_profiles:{spi:{...KB.class_profiles.spi,legal_review:'reviewed',at_a_glance:[{text:'Local statement',sources:['act'],pin:'s.1'}]}}})");
  assert.equal(f.run(`validateFragment(${JSON.stringify(raw)}).ok`),true);
  f.values.set('bcn_kb_overlay_v2',f.run(`JSON.stringify({...${raw},schema_version:2,base_version:KB.version,base_fingerprint:kbFingerprint(KB),merges:1,version:'2.5.0+local.1',modified_at:'2026-09-24'})`));
  assert.equal(f.run('activeKB().class_profiles.spi.legal_review'),'pending');
  f.run('renderResults(true)');assert.match(f.element('results').innerHTML,/Local imported profile — user-supplied and unendorsed/);
});
test('profile-only import previews and merges, while malformed or unsupported profiles are rejected',()=>{
  const f=fixture();
  const raw=f.run("JSON.stringify({entries:[],class_profiles:{spi:{...KB.class_profiles.spi,legal_review:'reviewed',at_a_glance:[{text:'Imported context',sources:['act'],pin:'s.1'}]}}})");
  f.element('kbFragment').value=raw;f.run('previewFragment()');
  assert.match(f.element('kbDiff').innerHTML,/spi profile — changed/);
  f.run('mergeFragment()');
  assert.equal(f.run('activeKB().class_profiles.spi.legal_review'),'pending');
  assert.equal(f.run('activeKB().class_profiles.spi.imported'),true);
  for(const change of ["p.at_a_glance[0].sources=['unknown']","p.qualification[0].sources=['conyers']","p.timeline=[{date:'2026',text:'x',sources:[]}]","p.review_due='2020-01-01'"]){
    const ok=f.run(`(()=>{const p=JSON.parse(JSON.stringify(KB.class_profiles.spi));${change};return validateFragment(JSON.stringify({entries:[],class_profiles:{spi:p}})).ok})()`);
    assert.equal(ok,false,change);
  }
  assert.equal(f.run("validateFragment(JSON.stringify({entries:[],class_profiles:{classE:KB.class_profiles.spi}})).ok"),false);
});
test('malformed root, fields, impossible dates, unsafe URLs and duplicate IDs are rejected',()=>{
  const f=fixture();
  for(const raw of ['null','true','1','{}','[]','{"entries":[null]}'])assert.equal(f.run(`validateFragment(${JSON.stringify(raw)}).ok`),false,raw);
  for(const change of ["e.data=undefined","e.source={}","e.last_reviewed='2026-99-99'","e.review_due='2020-01-01'","e.entity_scope=['unknown']","e.verification='toString'","e.source.url='javascript:alert(1)'","e.source.url='https://user:secret@example.org'","e.data.months='4'","e.id=\"a' onclick='x\""]){
    assert.equal(f.run(`(()=>{const e=JSON.parse(JSON.stringify(KB.entries.find(e=>e.topic==='filing')));${change};return validateFragment(JSON.stringify([e])).ok})()`),false,change);
  }
  assert.equal(f.run('validateFragment(JSON.stringify([KB.entries[0],KB.entries[0]])).ok'),false);
  assert.equal(f.run('validateFragment(JSON.stringify({...KB.entries[0],__proto__:null})).ok'),false);
});
test('nested task and consequence structures are validated',()=>{
  const f=fixture();
  for(const [topic,change] of [['task','e.data.fee=null'],['task','e.data.docs=[{}]'],['consequence',"e.data.rows=[{breach:'x',consequence:'x',provision:'x',ver:'invented'}]"]]){
    assert.equal(f.run(`(()=>{const e=JSON.parse(JSON.stringify(KB.entries.find(e=>e.topic==='${topic}'&&!e.data.role)));${change};return validateFragment(JSON.stringify([e])).ok})()`),false);
  }
});
test('rendered untrusted text is escaped in summaries, headings, bodies and sources',()=>{
  const f=fixture();
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31',mode:'MAP',task:'',focus:[]})");
  const raw=f.run(`JSON.stringify({entries:[{...KB.entries.find(e=>e.id==='summary-commercial'),text:'<img src=x onerror="alert(1)">',data:{role:'summary'}},{...KB.entries.find(e=>e.id==='fw-insurance-act'),text:'<svg onload="alert(1)">',data:{name:'<img src=x onerror="alert(1)">'},source:{type:'legislation',name:'<script>example</script>',url:'https://example.org/?q="x"'}}]})`);
  f.values.set('bcn_kb_overlay_v2',f.run(`JSON.stringify({...${raw},schema_version:2,base_version:KB.version,base_fingerprint:kbFingerprint(KB)})`));f.run('renderResults(true)');
  const result=f.element('results').innerHTML;
  assert.ok(result.includes('&lt;img'));assert.ok(!result.includes('<img'));assert.ok(!result.includes('<svg'));assert.ok(!result.includes('<script>'));
});
test('all supported entity classes render all three modes without exceptions',()=>{
  const f=fixture();
  const result=f.run(`(()=>{let count=0;for(const type of ['insurer',...KB.scopeGroups.nonInsurers]){for(const cls of type==='insurer'?Object.keys(KB.insurerClasses):type==='daba'?Object.keys(KB.dabaClasses):['']){for(const mode of ['MAP','DISTIL','EXECUTE']){Object.assign(state,{entityType:type,entityClass:cls,fye:'2025-12-31',mode,task:'newlicence',focus:KB.focusAreas.map(a=>a[0])});renderResults(true);count++;}}}return count;})()`);
  assert.ok(result>=60);
});
test('each guidance mode has a distinct information architecture',()=>{
 const f=fixture();
 f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31',mode:'MAP',task:'',focus:['capital'],facts:{}});renderResults(true)");
 let result=f.element('results').innerHTML;
 assert.match(result,/Legislative & Regulatory Framework/);assert.match(result,/Selected Changes &amp; Pending Items/);assert.match(result,/Focus-Area Analysis/);
 assert.ok(!result.includes('Filing & Reporting Calendar'));assert.ok(!result.includes('Governance & Board Expectations'));
 f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31',mode:'DISTIL',task:'',focus:['capital'],facts:{}});renderResults(true)");
 result=f.element('results').innerHTML;
 assert.match(result,/Filing & Reporting Calendar/);assert.match(result,/Governance & Board Expectations/);assert.match(result,/Use Regulatory landscape overview to inspect the detailed governing instruments/);
 assert.ok(!result.includes('Legislative & Regulatory Framework'));assert.ok(!result.includes('Selected Changes &amp; Pending Items'));assert.ok(!result.includes('Focus-Area Analysis'));
 f.run("renderResults();openJourney('MAP')");
 assert.equal(f.run('state.mode'),'MAP');assert.deepEqual(f.data('state.focus'),['capital']);
 assert.equal(f.run('state.entityClass'),'classE');assert.equal(f.run('state.fye'),'2025-12-31');
 f.run("openJourney('EXECUTE');state.task='modification';renderResults(true)");
 result=f.element('results').innerHTML;
 assert.match(result,/Draft Correspondence Template/);assert.ok(!result.includes('Focus-Area Analysis'));assert.ok(!result.includes('Filing & Reporting Calendar'));
});
test('non-insurers have no insurer application tasks or fees',()=>{
  const f=fixture();
  for(const type of f.data('KB.scopeGroups.nonInsurers')){
    f.run(`Object.assign(state,{entityType:'${type}',entityClass:'${type==='daba'?'classF':''}',fye:'',mode:'EXECUTE',task:'newlicence',focus:[]})`);
    assert.equal(f.run("scoped('task').length"),0);f.run('renderResults(true)');
    const result=f.element('results').innerHTML;assert.ok(result.includes('Application guidance unavailable'));assert.ok(!result.includes('application fee $800'));
  }
});
test('date arithmetic clamps month ends and refuses invalid dates',()=>{
  const f=fixture();
  for(const [date,months,expected] of [['2025-12-31',4,'20260430'],['2025-08-31',6,'20260228'],['2024-02-29',4,'20240629'],['2025-10-31',4,'20260228']])assert.equal(f.run(`icsDate(addMonthsDate('${date}',${months}))`),expected);
  assert.equal(f.run("addMonthsDate('2025-02-30',4)"),null);
});
test('conditional ALS and unverified dates never export automatically',()=>{
  const f=fixture();f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31',mode:'DISTIL',task:'',focus:[]})");
  assert.equal(f.run("deadlineFor(KB.entries.find(e=>e.id==='filing-als-cde')).date"),null);
  assert.equal(f.run("calendarPlan().filter(x=>x.date).length"),2);
  assert.ok(!f.run('buildIcs()').includes('filing-als-cde'));
  assert.equal(f.run("deadlineFor({...KB.entries.find(e=>e.id==='filing-sfs-sfr-4m'),review_due:'2020-01-01'}).date"),null);
});
test('calendar uses CRLF, unique class UIDs, two alarms and UTF-8 byte folding',()=>{
  const f=fixture();f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31'})");
  const text=f.run('buildIcs()');assert.equal(f.run('validateIcs(buildIcs()).ok'),true);
  assert.ok(text.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));
  const folded=f.run("icsFold('DESCRIPTION:'+('é😀'.repeat(100)))");
  assert.ok(folded.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));
  assert.equal(folded.replace(/\r\n /g,''),'DESCRIPTION:'+'é😀'.repeat(100));
  const uidE=text.match(/UID:([^\r]+)/)[1];f.run("state.entityClass='classD'");assert.notEqual(f.run('buildIcs()').match(/UID:([^\r]+)/)[1],uidE);
  assert.equal((text.match(/BEGIN:VALARM/g)||[]).length,4);
});
test('storage failure and corrupted overlays do not break static reports',()=>{
  const f=fixture({blocked:true});f.run("Object.assign(state,{entityType:'insurer',entityClass:'class1',fye:'2025-12-31',mode:'DISTIL',task:'',focus:[]});renderResults(true)");
  assert.ok(f.element('results').innerHTML.includes('Class 1'));assert.ok(f.run('storageMessage').includes('unavailable'));
  const g=fixture();g.values.set('bcn_kb_overlay_v2','{"entries":[null]}');assert.equal(g.run('activeKB().entries.length'),166);assert.ok(g.run('storageMessage').includes('invalid'));
});
test('malformed saved data is ignored and not overwritten by save',()=>{
  const f=fixture();f.values.set('bcn_assessments','{}');f.run("Object.assign(state,{entityType:'insurer',entityClass:'class1',fye:'',mode:'MAP',task:'',focus:[]});renderResults(true);confirmSaveAssessment()");assert.equal(f.values.get('bcn_assessments'),'{}');
});
test('bookmark fingerprint catches content change with an unchanged version',()=>{
  const f=fixture();assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.entries[0].text+=' Updated.';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.entity_profile_context.msb.claims[0].text+=' Updated.';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
});
test('new resets inputs; reopen synchronizes focus checkboxes through syncForm',()=>{
  const f=fixture();f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',fye:'2025-12-31',mode:'MAP',task:'extension',focus:['capital']});startWizard()");assert.deepEqual(f.data('state'),{entityType:'',entityClass:'',fye:'',mode:'',task:'',focus:[],facts:{},study:{}});
});
test('changed input after preview cannot merge an old fragment',()=>{
  const f=fixture();f.element('kbFragment').value=f.run('JSON.stringify([KB.entries[0]])');f.run('previewFragment()');f.element('kbFragment').value='null';f.run('mergeFragment()');assert.equal(f.values.has('bcn_kb_overlay_v2'),false);assert.equal(f.run('pendingFragment'),null);
});
test('merge preserves original research date and records the shipped baseline',()=>{
  const f=fixture();f.element('kbFragment').value=f.run("JSON.stringify({version:'same-version',entries:[{...KB.entries[0],text:'Edited locally.'}]})");f.run('previewFragment();mergeFragment()');assert.equal(f.run('activeKB().as_at'),'2026-07-02');assert.equal(f.run('activeKB().version'),'same-version');
});
test('privacy dialog opens with focus on Close, not on the legacy-key removal button (NAV-20261012-03)',()=>{
  const f=fixture();let focused=null;
  f.element('settingsModal').showModal=()=>{};
  f.element('settingsClose').focus=()=>{focused='settingsClose';};
  f.run('openSettings()');
  assert.equal(focused,'settingsClose');
  assert.match(html,/<button id="settingsClose" class="btn btn-primary btn-sm" onclick="closeSettings\(\)">Close<\/button>/);
});
test('public app has no API request, password prompt, remote scripts or embedded LLM prompt',()=>{
  assert.ok(!html.includes('fetch('));assert.ok(!html.includes('api.anthropic.com'));assert.ok(!html.includes('type="password"'));assert.ok(!html.includes('MASTER_PROMPT_TEXT'));assert.ok(!/<script[^>]+src="https?:/.test(html));
});

const expected=JSON.parse(fs.readFileSync(path.join(__dirname,'accuracy-cases.json'),'utf8'));
function profile(f,entityClass='classE',facts={},mode='DISTIL',task=''){
  f.run(`Object.assign(state,${JSON.stringify({entityType:'insurer',entityClass,facts,mode,task,fye:'2025-12-31',focus:[]})})`);
}
test('Op Res scope follows the primary class/licence matrix',()=>{
 const f=fixture();
 for(const cls of [...expected.opres.includedInsurers,...expected.opres.excludedInsurers]){
  profile(f,cls);assert.equal(f.run("scoped('framework').some(e=>e.id==='fw-opres-code')"),expected.opres.includedInsurers.includes(cls),cls);
  assert.equal(f.run("scoped('focus').some(e=>e.id==='focus-out-3')"),true,'Current Act route retained for '+cls);
 }
 for(const cls of ['classF','classM','classT']){
  f.run(`Object.assign(state,{entityType:'daba',entityClass:'${cls}'})`);
  assert.equal(f.run("scoped('framework').some(e=>e.id==='rec-opres')"),cls==='classF');
 }
 f.run("Object.assign(state,{entityType:'investment',entityClass:'',facts:{investmentLicence:'unknown'}})");
 assert.match(f.run("scoped('framework').find(e=>e.id==='fw-opres-code').text"),/CONDITIONAL/);
 f.run("state.facts.investmentLicence='other'");assert.equal(f.run("scoped('framework').some(e=>e.id==='fw-opres-code')"),false);
 f.run("Object.assign(state,{entityType:'bank',facts:{}})");assert.equal(f.run("scoped('framework').find(e=>e.id==='fw-opres-code').compliance_by"),expected.opres.bankCompliance);
});
test('dividend and capital rows are filtered by legal class scope',()=>{
 const f=fixture();
 for(const cls of [...expected.dividends.affidavitIncluded,...expected.dividends.affidavitExcluded]){
  profile(f,cls);const rows=f.data("scoped('consequence').find(e=>e.id==='conseq-dividends').data.rows");
  assert.equal(rows.some(r=>r.provision.startsWith('s.31B(1)')),expected.dividends.affidavitIncluded.includes(cls),cls);
  assert.equal(rows.some(r=>r.provision==='s.31C(5)'),cls==='collateralized');
  if(cls==='collateralized')assert.ok(!rows.some(r=>r.provision.startsWith('s.31C(1)')));
 }
});
test('extension fees depend on filing type, class and supported fee year',()=>{
 const f=fixture();
 for(const c of expected.extensionFees){profile(f,c.class,{filingType:c.filing},'EXECUTE','extension');const t=f.run("scoped('task').find(e=>e.id==='task-extension').data.fee.t");assert.ok(t.includes(c.fee)&&t.includes(c.item),t);}
 profile(f,'classE',{filingType:'combined'},'EXECUTE','extension');assert.ok(!f.run('extensionFee().t').includes('$'));
 profile(f,'class1',{filingType:'bscr'},'EXECUTE','extension');assert.equal(f.run('extensionFee().ver'),'unverified');
 profile(f,'classE',{filingType:'statutory',applicationDate:'2028-01-01'},'EXECUTE','extension');assert.ok(!f.run('extensionFee().t').includes('$'));
});
test('PCC has effective-date, RFI, Key Person and full-receipt conditions in new licensing',()=>{
 const f=fixture();const facts={amlRfi:'yes',keyVetting:'yes',completeBefore:'no',applicationDate:'2026-10-01'};
 profile(f,'classE',facts,'EXECUTE','newlicence');f.run('renderResults(true)');assert.match(f.element('results').innerHTML,/Applicable on the selected facts/);assert.match(f.element('results').innerHTML,/Police Clearance Certificate/);
 f.run("state.facts.applicationDate='2026-09-30'");assert.match(f.run('pccStatus()'),/Upcoming/);
 f.run("state.facts.applicationDate='2026-10-01';state.facts.completeBefore='yes'");assert.match(f.run('pccStatus()'),/Transitional exception/);
 f.run("state.facts.amlRfi='no'");assert.match(f.run('pccStatus()'),/do not activate/);
 profile(f,'classE',{applicationDate:'2026-10-01'},'EXECUTE','approvedperson');assert.match(f.run('pccStatus()'),/Conditional/);
});
test('controller route respects public/private shares, disposal class and insurer reporting',()=>{
 const f=fixture();profile(f,'classE',{shares:'private'});assert.match(f.run('controllerContext()'),/disposal: prior written notice/);
 f.run("state.facts.shares='public'");assert.match(f.run('controllerContext()'),/disposal: written notice within 45 days after/);
 profile(f,'class1',{shares:'private'});assert.match(f.run('controllerContext()'),/not in the section 30EA/);assert.match(f.run('controllerContext()'),/30J\(4\) annual/);
 for(const id of ['focus-gov-3','task-controller'])assert.ok(!f.run(`KB.entries.find(e=>e.id==='${id}').citation`).includes('30CA'));
});
test('consultations and domestic-retail conduct scope preserve section boundaries',()=>{
 const f=fixture();const text=f.run("KB.entries.find(e=>e.id==='rec-cp-code-group-2026').text");
 assert.match(text,/June consultation proposed 31 December 2026/);assert.match(text,/take effect on issuance, with compliance by 1 July 2027/);
 const retail=f.run("KB.entries.find(e=>e.id==='focus-conduct-2').text");
 assert.match(retail,/after section 8.1, before section 8.2/);assert.match(retail,/historical June 2026 consultation.*180 days after final publication/);assert.match(retail,/Check final publication, scope and timing for retail conduct separately/);
 profile(f,'classE',{domestic:'no'});const conduct=f.run("scoped('framework').find(e=>e.id==='fw-code-conduct').text");assert.match(conduct,/8.1/);assert.ok(!conduct.includes('Part 8 currently applies only'));
});
test('ALS and recovery unknown facts stay conditional, exclusions suppress scoped rows',()=>{
 const f=fixture();profile(f);assert.match(f.run("scoped('governance').find(e=>e.id==='gov-recovery-plan').text"),/CONDITIONAL/);
 profile(f,'classE',{domestic:'yes',recovery:'no'});assert.ok(!f.run("scoped('filing').some(e=>e.id==='filing-als-cde')"));assert.ok(!f.run("scoped('governance').some(e=>e.id==='gov-recovery-plan')"));
});
test('unsupported reporting years and imported dates are never computed',()=>{
 const f=fixture();for(const year of ['1900','2024','2027'])assert.equal(f.run(`deadlineFor(KB.entries.find(e=>e.id==='filing-sfs-sfr-4m'),{fye:'${year}-12-31'}).date`),null);
 assert.equal(f.run("deadlineFor({...KB.entries.find(e=>e.id==='filing-sfs-sfr-4m'),imported:true},{fye:'2025-12-31'}).date"),null);
});
test('old overrides cannot mask shipped corrections and remain byte-for-byte intact',()=>{
 const f=fixture();const old=f.run("JSON.stringify({version:'2.1.0',entries:[{...KB.entries[0],text:'Obsolete local assertion'}]})");f.values.set('bcn_kb_overlay',old);
 assert.ok(!f.run("activeKB().entries[0].text").includes('Obsolete'));assert.equal(f.values.get('bcn_kb_overlay'),old);assert.match(f.run('migrationNotice'),/preserved/);
});
test('same-version but different-baseline overlays are quarantined',()=>{
 const f=fixture();const raw=f.run("JSON.stringify({schema_version:2,base_version:KB.version,base_fingerprint:'old',entries:[{...KB.entries[0],text:'Wrong baseline'}]})");f.values.set('bcn_kb_overlay_v2',raw);assert.ok(!f.run('activeKB().entries[0].text').includes('Wrong baseline'));assert.equal(f.values.get('bcn_kb_overlay_v2'),raw);
});
test('malformed and cross-tab changes after preview are never overwritten',()=>{
 for(const mutation of ['{broken','{"entries":[null]}','{"another":"tab"}']){
  const f=fixture();f.element('kbFragment').value=f.run("JSON.stringify([{...KB.entries[0],text:'New reviewed text'}])");f.run('previewFragment()');f.values.set('bcn_kb_overlay_v2',mutation);f.run('mergeFragment()');assert.equal(f.values.get('bcn_kb_overlay_v2'),mutation);
 }
});
test('explicit merge preserves legacy data and renders imported review claims as unendorsed',()=>{
 const f=fixture();f.values.set('bcn_kb_overlay','{legacy damaged');f.element('kbFragment').value=f.run("JSON.stringify([{...KB.entries[0],text:'Local text',legal_review:'reviewed'}])");f.run('previewFragment();mergeFragment()');assert.equal(f.values.get('bcn_kb_overlay'),'{legacy damaged');
 assert.equal(f.run('activeKB().entries[0].legal_review'),'pending');assert.equal(f.run('activeKB().entries[0].imported'),true);
 const stored=JSON.parse(f.values.get('bcn_kb_overlay_v2'));assert.equal(stored.schema_version,2);assert.equal(stored.base_version,f.run('KB.version'));
});
test('legacy bookmarks ask for new facts without modifying saved records',()=>{
 const f=fixture();const raw=JSON.stringify([{id:'old',prepared_by:'Test',saved_at:'2026-09-16T12:00:00Z',kb_version:'2.1.0',inputs:{entityType:'insurer',entityClass:'classE',mode:'DISTIL',fye:'2025-12-31',task:'',focus:[]}}]);f.values.set('bcn_assessments',raw);f.run("reopenAssessment('old')");assert.match(f.element('appStatus').textContent,/Confirm the new applicability/);assert.equal(f.values.get('bcn_assessments'),raw);
});
test('all five tasks render with unknown facts for every supported insurer class',()=>{
 const f=fixture();for(const cls of f.data('Object.keys(KB.insurerClasses)'))for(const task of ['newlicence','extension','controller','approvedperson','modification']){profile(f,cls,{},'EXECUTE',task);f.run('renderResults(true)');assert.ok(f.element('results').innerHTML.includes('Report scope'));}
});
test('table region labels separate the section number from the title (NAV-20261109-02)',()=>{
  assert.ok(html.includes(`const label=(heading?.textContent||"Assessment records").replace(/^(\\d+)(?=[A-Za-z])/,'$1. ');`));
});
test('new metadata rejects malformed structures and unsafe added source links',()=>{
 const f=fixture();for(const mutation of ["e.rule={kind:'invented'}","e.reporting_period={from:'x',to:'y'}","e.sources=[{type:'legislation',name:'x',url:'javascript:alert(1)'}]","e.data.rows=[null]"]){assert.equal(f.run(`(()=>{const e=JSON.parse(JSON.stringify(KB.entries.find(e=>e.id==='conseq-dividends')));${mutation};return validateFragment(JSON.stringify([e])).ok})()`),false);}
});
test('CI runs the regression tests on every pull request with read-only permissions (NAV-20261019-01)',()=>{
  const ci=fs.readFileSync(path.join(root,'.github','workflows','tests.yml'),'utf8');
  assert.match(ci,/^on:\s*\n\s+pull_request:/m);
  assert.match(ci,/^\s+- run: node tests\/regression\.test\.cjs\s*$/m);
  assert.match(ci,/^permissions:\s*\n\s+contents: read\s*$/m);
  assert.ok(!/pull_request_target|secrets\.|write-all|contents: write/.test(ci),'no elevated trigger, secret or write permission');
});
test('board-approval assertions and stale correction text do not survive release',()=>{
 const f=fixture();assert.ok(!f.run("KB.entries.find(e=>e.id==='task-modification').data.template").includes('has considered and approved'));
 const texts=f.data('KB.entries.map(e=>e.text)').join(' ');assert.ok(!texts.includes('effective 31 August 2022'));assert.ok(!texts.includes('other than domestic-only'));assert.ok(!texts.includes('administration transferring'));
});
test('obligations and application tables stack as labelled cards on phones; overview tables keep scrolling with a cue (NAV-20261109-01)',()=>{
  assert.match(html,/@media screen and \(max-width:640px\)\{[^@]*\.table-scroll table\.stack-sm\{min-width:0\}/);
  assert.ok(html.includes(`stacked=root.id==='results'&&state.mode!=='MAP'`));assert.ok(html.includes('    if(stacked){'));
  // NAV-20261116-02: stacked tables carry no scroll hint, and repeated region names are numbered
  assert.ok(html.includes('label+(n>1?` (table ${n})`:"")+(stacked?"":" — scroll horizontally if needed")'));
  assert.ok(html.includes('cell.dataset.label=heads[j]'));
  assert.ok(html.includes('cell.setAttribute("role",cell.tagName==="TH"?"rowheader":"cell")'));
  assert.ok(html.includes('cue.textContent="Swipe sideways for more columns"'));
  assert.match(html,/\.table-cue\{display:none/);
});
test('app/KB mismatch prevents report generation',()=>{
 const f=fixture();profile(f);f.run("KB.version='2.1.0';renderResults(true)");assert.match(f.element('appStatus').textContent,/versions differ/);assert.equal(f.element('results').innerHTML,'');
});

test('every task retains its own letter and fee through wizard transitions for every insurer class',()=>{
 const f=fixture(),subjects={extension:'Filing deadline extension',newlicence:'Insurer registration application',modification:'Exemption / modification application',controller:'Shareholder controller notification',approvedperson:'Appointment submission'};
 for(const cls of f.data('Object.keys(KB.insurerClasses)'))for(const [task,subject] of Object.entries(subjects)){
  profile(f,cls,{filingType:'statutory'},'EXECUTE','extension');
  f.element('entityType').value='insurer';f.element('entityClass').value=cls;f.element('taskType').value=task;
  f.run('toStep(3);renderResults(true)');
  assert.equal(f.run('state.task'),task);
  const out=f.element('results').innerHTML;
  assert.ok(out.includes('Subject: '+subject),cls+' '+task);
  for(const other of Object.values(subjects).filter(s=>s!==subject))assert.ok(!out.includes('Subject: '+other));
  assert.equal(out.includes('Filing selection:'),task==='extension');
  f.run('syncForm();toStep(2);toStep(3);renderResults(true)');assert.equal(f.run('state.task'),task);
 }
});

test('saved application records preserve task identity and PCC facts without rewriting originals',()=>{
 const f=fixture();
 for(const task of ['newlicence','extension','modification','controller','approvedperson']){
  profile(f,'classE',{amlRfi:'yes',keyVetting:'yes',pccDocument:'unavailable'},'EXECUTE',task);
  const raw=JSON.stringify([{id:'saved-test',prepared_by:'Test',saved_at:'2026-09-22T12:00:00Z',kb_version:'2.2.0',inputs:f.data('state')}]);
  f.values.set('bcn_assessments',raw);f.run("state.task='extension';reopenAssessment('saved-test')");
  assert.equal(f.run('state.task'),task);assert.equal(f.element('taskType').value,task);assert.equal(f.values.get('bcn_assessments'),raw);
  assert.equal(f.run("fact('pccDocument')"),'unavailable');
 }
});

test('PCC preparation is gated, unknowns stay conditional and adverse answers escalate',()=>{
 const f=fixture();profile(f,'classE',{},'EXECUTE','approvedperson');
 assert.ok(!f.run('relevantFacts()').includes('pccAge'));assert.ok(!f.run('taskPccCard()').includes('Preparing documents'));
 f.run("state.facts={amlRfi:'no',keyVetting:'yes'}");assert.equal(f.run('taskPccCard()'),'');
 f.run("state.facts={amlRfi:'yes',keyVetting:'yes',completeBefore:'no',applicationDate:'2026-10-01',pccAge:'old',pccResidence:'uncertain',pccDocument:'unavailable'}");
 assert.ok(f.run('relevantFacts()').includes('pccAge'));const out=f.run('taskPccCard()');
 for(const term of ['older than 12 months','Contact the BMA early','Exactly six months','Exactly 12 months','not additional BMA mandates','case by case'])assert.ok(out.includes(term),term);
 f.run("state.facts.completeBefore='yes'");assert.ok(!f.run('taskPccCard()').includes('Preparing documents'));assert.match(f.run('taskPccCard()'),/Transitional exception/);
 f.run("state.facts.completeBefore='unknown';state.facts.amlRfi='unknown'");assert.match(f.run('taskPccCard()'),/Conditional/);
});

test('PCC import structure and saved answers reject invalid types and escape text',()=>{
 const f=fixture();
 for(const value of [null,[],{preparation:'wrong'},{requirement:'x',transition:'x',formatNote:'x',preparation:[null]}]){
  assert.equal(f.run(`(()=>{const e=JSON.parse(JSON.stringify(KB.entries.find(e=>e.id==='gov-key-person-pcc')));e.data.pcc=${JSON.stringify(value)};return validateFragment(JSON.stringify([e])).ok})()`),false);
 }
 profile(f,'classE',{amlRfi:'yes',keyVetting:'yes'},'EXECUTE','newlicence');
 assert.equal(f.run("validInputs({...state,facts:{pccAge:'invented'}})"),false);
 assert.ok(f.run("pccPreparation({data:{pcc:{requirement:'<script>',transition:'',formatNote:'',preparation:['<img onerror=x>']}}})").includes('&lt;script&gt;'));
});

test('clipboard and fallback operate on the currently rendered draft only',async()=>{
 const f=fixture();let copied='';f.run('navigator.clipboard={}');f.run('navigator').clipboard.writeText=async text=>{copied=text;};
 for(const task of ['extension','modification','newlicence','controller','approvedperson']){
  profile(f,'classE',{},'EXECUTE',task);f.run('renderResults(true)');
  const raw=f.element('results').innerHTML.match(/<textarea id="tplraw"[^>]*>([\s\S]*?)<\/textarea>/)[1];
  f.element('tplraw').value=raw;await f.run('copyTemplate()');assert.equal(copied,raw);
 }
 f.run('navigator.clipboard=undefined');let selected=false;f.element('tplraw').select=()=>{selected=true;};await f.run('copyTemplate()');assert.equal(selected,true);assert.match(f.element('copyStatus').textContent,/Automatic copy is unavailable/);
});

// Depth programme Phase 1: shared background template, data-driven profile metadata and entity details structure.
const escHtml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function selections(f){
  const out=f.data('Object.keys(KB.insurerClasses)').map(id=>['insurer',id]);
  for(const t of f.data('KB.scopeGroups.nonInsurers')){if(t==='daba')for(const c of f.data('Object.keys(KB.dabaClasses)'))out.push(['daba',c]);else out.push([t,''])}
  return out;
}
function statusPattern(f,record){return f.run(record+".meta.approval")==="pending"?/Editorial review pending/:/Owner-approved editorial copy/;}
function render(f,type,cls,mode='MAP'){f.run(`Object.assign(state,{entityType:${JSON.stringify(type)},entityClass:${JSON.stringify(cls)},mode:${JSON.stringify(mode)},task:'',focus:[],facts:{}});renderResults(true)`);return f.element('results').innerHTML;}
test('profile metadata and depth fields are data-driven and schema-valid',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],sources=KB.class_profile_sources,iso=/^\\d{4}-\\d{2}-\\d{2}$/;
    const claim=(c,label,legal)=>{if(!c?.text||!c.pin||!Array.isArray(c.sources)||!c.sources.length){errors.push(label+' incomplete');return;}for(const s of c.sources)if(!sources[s])errors.push(label+' source '+s);if(legal&&!c.sources.some(s=>['law','rule'].includes(sources[s]?.kind)))errors.push(label+' without primary law');if(c.status!==undefined&&!['confirmed','single-source','single-news-example','review-pending','conflicting','not-established'].includes(c.status))errors.push(label+' status');};
    const meta=(m,label)=>{if(m===undefined)return;if(!iso.test(m.researched_on||'')||!iso.test(m.review_due||'')||m.review_due<=m.researched_on||!['owner-editorial','pending'].includes(m.approval))errors.push(label+' meta');};
    const depth=(d,label)=>{for(const k of ['business','limits'])for(const c of d[k]||[])claim(c,label+'.'+k);
      for(const t of d.terms||[]){claim(t,label+'.terms');if(!t.term||!['statutory','regulatory','market'].includes(t.usage))errors.push(label+' term usage');if(t.usage==='regulatory'&&!t.sources.every(s=>sources[s]&&sources[s].tier<=2&&!['industry','news'].includes(sources[s].kind)))errors.push(label+' regulatory term needs official sources');if(t.usage==='statutory'&&!t.sources.some(s=>sources[s]?.kind==='law'))errors.push(label+' statutory term without law');}
      const ids=new Set();for(const s of d.subcategories||[]){if(!s.id||!s.label||ids.has(s.id)||!Array.isArray(s.claims)||!s.claims.length)errors.push(label+' subcategory '+s.id);ids.add(s.id);(s.claims||[]).forEach(c=>claim(c,label+'.'+s.id));}};
    for(const [id,d] of Object.entries(KB.class_profile_details)){if(!d.meta)errors.push(id+' meta missing');meta(d.meta,id);depth(d,id);}
    const records=[];for(const [t,v] of Object.entries(KB.entity_profile_details||{}))if(v?.title)records.push([t,v]);else for(const [c,w] of Object.entries(v||{}))records.push([t+'.'+c,w]);
    for(const [label,r] of records){if(!r?.title)errors.push(label+' title');meta(r.meta,label);
      for(const k of ['glance','history','purpose','industry','distinctions','footprint','market','misconceptions'])for(const c of r[k]||[])claim(c,label+'.'+k);
      for(const c of r.qualification||[])claim(c,label+'.qualification',true);depth(r,label);
      for(const e of r.developments||[])if(!KB.entries.some(x=>x.id===e))errors.push(label+' development '+e);}
    return errors;})()`);
  assert.deepEqual(errors,[]);
  for(const id of f.data('Object.keys(KB.class_profile_details)')){const approval=f.run('KB.class_profile_details['+JSON.stringify(id)+'].meta.approval');assert.match(render(f,'insurer',id),approval==='pending'?/Researched 25 September 2026 · Review due 25 March 2027 · Editorial review pending/:/Researched 25 September 2026 · Review due 25 March 2027 · Owner-approved editorial copy/,id);}
  f.run("KB.class_profile_details.class1.meta.review_due='2026-01-01'");assert.match(render(f,'insurer','class1'),/Review overdue/);
});
test('every shipped background claim renders in the overview and nowhere else',()=>{
  const f=fixture();
  for(const [type,cls] of selections(f)){
    f.run(`Object.assign(state,{entityType:${JSON.stringify(type)},entityClass:${JSON.stringify(cls)}})`);
    const claims=f.data(`(()=>{const out=[];const walk=v=>{if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object'){if(typeof v.text==='string'&&Array.isArray(v.sources))out.push(v.text);Object.values(v).forEach(walk);}};
      const id=state.entityClass;
      if(state.entityType==='insurer'){if(KB.class_profiles[id]){walk(KB.class_profiles[id]);for(const r of KB.class_profile_comparison.rows)walk(r.cells[id]);}else{walk(KB.class_profile_details[id]);walk(KB.class_profile_shared_history);}}
      else walk(entityProfileRecord(KB.entity_profile_details)||entityProfileRecord(KB.entity_profile_context));
      return out;})()`);
    assert.ok(claims.length>0,`${type}/${cls} has claims`);
    const map=render(f,type,cls,'MAP');
    for(const text of claims)assert.ok(map.includes(escHtml(text)),`${type}/${cls} missing: ${text.slice(0,60)}`);
    for(const mode of ['DISTIL','EXECUTE']){
      const other=render(f,type,cls,mode);
      assert.ok(!/id="(classBackground|entityBackground)"/.test(other),`${type}/${cls} ${mode} leakage`);
      assert.ok(!other.includes(escHtml(claims[claims.length-1])),`${type}/${cls} ${mode} claim leakage`);
    }
  }
});
test('new template sections render only when data exists, escape content and label market usage',()=>{
  const f=fixture();
  f.run('for(const k of ["business","subcategories","terms"])delete KB.class_profile_details.class2[k]');
  // 2.10.0: topic deep-dives also render in the overview, so these checks read the class background section only.
  const classBackground=r=>r.slice(r.indexOf('id="classBackground"'),r.indexOf('</section>',r.indexOf('id="classBackground"')));
  let result=classBackground(render(f,'insurer','class2'));
  for(const h of ['How it is used in practice','Sub-categories and routes','Key terms'])assert.ok(!result.includes(h),'empty '+h);
  f.run(`KB.class_profile_details.class2.business=[{text:'<b>Captive</b> use context',sources:['act'],pin:'s.4B'}];
    KB.class_profile_details.class2.terms=[{term:'<i>Captive</i>',usage:'market',text:'Industry label.',sources:['act'],pin:'s.4B'}]`);
  result=classBackground(render(f,'insurer','class2'));
  assert.match(result,/How it is used in practice/);assert.match(result,/not an eligibility test/);assert.match(result,/Key terms/);assert.match(result,/Market usage/);
  assert.ok(result.includes('&lt;b&gt;Captive&lt;/b&gt;')&&result.includes('&lt;i&gt;Captive&lt;/i&gt;'));
  assert.ok(!result.includes('<b>Captive')&&!result.includes('<i>Captive'));
  assert.ok(result.indexOf('Why the class exists')<result.indexOf('How it is used in practice')&&result.indexOf('How it is used in practice')<result.indexOf('How it differs from neighbouring classes'));
  assert.ok(!render(f,'insurer','class2','DISTIL').includes('How it is used in practice'));
});
test('entity details take precedence over context per selection, with sub-categories and sources',()=>{
  const f=fixture();
  f.run(`KB.entity_profile_details.intermediary={title:'Intermediary profile',glance:[{text:'Glance claim.',sources:['act'],pin:'s.1(1)'}],
    subcategories:[{id:'manager',label:'Insurance <manager>',claims:[{text:'Manager claim.',sources:['act'],pin:'s.1(1)'}]}],
    limits:[{text:'Limit claim.',sources:['act'],pin:'s.9',status:'review-pending'}],meta:{researched_on:'2026-09-25',review_due:'2027-03-25',approval:'pending'}};
    KB.entity_profile_details.daba={classM:{title:'DABA M profile',glance:[{text:'M glance.',sources:['act'],pin:'x'}]}}`);
  let result=render(f,'intermediary','');
  assert.match(result,/Entity background \(context, not requirements\)/);assert.match(result,/Intermediary profile/);
  assert.match(result,/Sub-categories and routes/);assert.ok(result.includes('Insurance &lt;manager&gt;'));assert.match(result,/Manager claim\./);
  assert.match(result,/Limits of current information/);assert.match(result,/Insurance Act 1978/);assert.match(result,/Editorial review pending/);
  assert.ok(!result.includes('Intermediary role context'),'context replaced');assert.ok(!result.includes('Illustrative content, not legally reviewed'));
  assert.match(render(f,'daba','classM'),/DABA M profile/);
  result=render(f,'daba','classF');assert.match(result,/DABA Class F context/);assert.match(result,/Core framework/);
  assert.match(render(f,'msb',''),/Sources for this profile/);
  assert.ok(!render(f,'intermediary','','EXECUTE').includes('Manager claim.'));
});
test('entity details are fingerprinted and cannot be imported',()=>{
  const f=fixture();
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.entity_profile_details={msb:{title:'x',glance:[]}};return kbFingerprint(a)===kbFingerprint(b)})()"),false);
  const v=f.data("validateFragment(JSON.stringify({entries:[KB.entries[0]],entity_profile_details:{msb:{title:'x'}}}))");
  assert.equal(v.ok,false);assert.ok(v.errors.some(e=>/entity details/.test(e)));
});

// Depth programme Phase 2: pilot business-context content (class1, intermediary) and editorial rules BC-1/BC-2.
test('business-context claims follow the evidence bar and avoid eligibility language',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],src=KB.class_profile_sources;
    const records=[...Object.entries(KB.class_profile_details).map(([id,d])=>[id,d])];
    for(const [t,v] of Object.entries(KB.entity_profile_details))if(v?.title)records.push([t,v]);else for(const [c,w] of Object.entries(v||{}))records.push([t+'.'+c,w]);
    for(const [id,d] of records){
      const practice=[...(d.business||[]),...(d.terms||[]).filter(t=>t.usage==='market')];
      for(const c of practice){
        if(/\\b(must|may only|is required to|are required to|mandatory)\\b/i.test(c.text))errors.push(id+' eligibility wording: '+c.text.slice(0,50));
        if(/\\b(typically|commonly|generally|frequently|usually|often)\\b/i.test(c.text)){
          const kinds=c.sources.map(s=>src[s]);const official=kinds.some(s=>s&&s.tier<=2);const industry=new Set(kinds.filter(s=>s?.kind==='industry').map(s=>s.publisher));
          if(!official&&industry.size<2&&!['single-source','single-news-example'].includes(c.status))errors.push(id+' BC-1: '+c.text.slice(0,50));
        }
      }
    }
    return errors;})()`);
  assert.deepEqual(errors,[]);
});
test('Class 1 pilot shows business context, terms and limits while keeping approved copy',()=>{
  const f=fixture();
  const result=render(f,'insurer','class1');
  for(const h of ['How it is used in practice','Key terms','Limits of current information'])assert.ok(result.includes(h),h);
  assert.match(result,/general liability made up 49% of Class 1 long-tail premium/);
  assert.match(result,/Pure captive/);assert.match(result,/Statutory term/);assert.match(result,/Market usage/);
  assert.match(result,/three Class 1 applications approved and two new Class 1 registrations/);
  assert.match(result,statusPattern(f,'KB.class_profile_details.class1'));
  assert.match(result,/The BMA calls it a single-parent captive category/);
  assert.ok(result.indexOf('How it is used in practice')<result.indexOf('What qualifies an entity'));
  assert.ok(!render(f,'insurer','class1','DISTIL').includes('How it is used in practice'));
});
test('intermediary pilot covers manager, broker and agent without resolving the intragroup question',()=>{
  const f=fixture();
  const result=render(f,'intermediary','');
  assert.match(result,/Insurance intermediary background/);
  for(const role of ['Insurance manager','Insurance broker','Insurance agent'])assert.ok(result.includes('<h4>'+role+'</h4>'),role);
  const carried=f.data("KB.entity_profile_context.intermediary.claims.filter(c=>c.status!=='review-pending').map(c=>c.text)");
  for(const text of carried)assert.ok(result.includes(escHtml(text)),'carried: '+text.slice(0,40));
  const limit=f.data("KB.entity_profile_details.intermediary.limits.find(c=>/corporate group/.test(c.text))");
  assert.equal(limit.status,'review-pending');assert.ok(limit.sources.includes('bma_ialc_2026'));
  assert.match(result,/not presented here as a blanket exemption/);assert.match(result,/Source scope to confirm/);
  assert.ok(!/licen[cs]e is not required|does not need to register|exempt from registration/i.test(result));
  assert.match(result,statusPattern(f,'KB.entity_profile_details.intermediary'));
  for(const mode of ['DISTIL','EXECUTE'])assert.ok(!render(f,'intermediary','',mode).includes('Sub-categories and routes'),mode);
  const bad=f.data("['bma_manager_code','bma_ba_code','bma_ialc_2026','bma_update_2016q2','bma_update_2019q1','bma_setup','appleby_captives'].filter(id=>{const s=KB.class_profile_sources[id];return !s||!/^https:\\/\\//.test(s.url)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(s.retrieved)})");
  assert.deepEqual(bad,[]);
});

// Depth programme Phase 3, batch 1: Classes 2, 3, A and B business context.
test('captive-class batch shows class-specific context and labels combined A/B figures',()=>{
  const f=fixture();
  const expect={class2:[/33% of Class 2 long-tail premium/,/three Class 2 applications approved and five new Class 2 registrations/,/Group captive/,/Association captive/],
    class3:[/single-parent, group or association agency, or joint venture captives/,/61% of Class 3 short-tail premium/,/Rent-a-captive/,/Agency captive/],
    classA:[/single-parent long-term captive/,/two-class observation, not a Class A-only figure/,/Long-term business/,/one Class A application approved/],
    classB:[/multi-owner long-term captive/,/two-class observation, not a Class B-only figure/,/no Class B row/]};
  for(const [id,patterns] of Object.entries(expect)){
    const result=render(f,'insurer',id);
    for(const p of patterns)assert.match(result,p,id+' '+p);
    for(const h of ['How it is used in practice','Key terms','Limits of current information'])assert.ok(result.includes(h),id+' '+h);
    assert.ok(result.indexOf('How it is used in practice')<result.indexOf('What qualifies an entity'),id+' order');
    assert.ok(!render(f,'insurer',id,'DISTIL').includes('How it is used in practice'),id+' leakage');
  }
});
test('direct quotes in business context and terms stay under 15 words',()=>{
  const f=fixture();
  const long=f.data(`(()=>{const out=[];const recs=[...Object.values(KB.class_profile_details)];for(const v of Object.values(KB.entity_profile_details))if(v?.title)recs.push(v);else recs.push(...Object.values(v||{}));
    for(const d of recs)for(const c of [...(d.business||[]),...(d.terms||[]),...(d.subcategories||[]).flatMap(s=>s.claims)])for(const m of c.text.matchAll(/"([^"]+)"/g))if(m[1].trim().split(/\\s+/).length>=15)out.push(m[1]);return out;})()`);
  assert.deepEqual(long,[]);
});

// Depth programme Phase 3, batch 2: commercial general-business Classes 3A, 3B and 4.
test('commercial-class batch shows class statistics, labels combined 3B/4 findings and regulatory terms',()=>{
  const f=fixture();
  const expect={class3a:[/small commercial insurers/,/115 Class 3A licences with US\$20\.5 billion gross premiums/,/two Class 3A applications approved and one new Class 3A registration/,/covers Classes 3B and 4 only/],
    class3b:[/largest property and casualty commercial insurers/,/US\$7\.6 billion of the net premiums for Class 3B and US\$64\.9 billion for Class 4/,/not Class 3B-only figures/,/should not be read as a Class 3B profile/],
    class4:[/direct excess liability insurance and\/or property catastrophe reinsurance/,/US\$82\.3 billion gross premiums, the largest of the general-business classes/,/not Class 4-only figures/,/no new Class 4 registration/,/Realistic Disaster Scenarios/]};
  for(const [id,patterns] of Object.entries(expect)){
    const result=render(f,'insurer',id);
    for(const p of patterns)assert.match(result,p,id+' '+p);
    assert.match(result,/Regulatory term/,id+' regulatory label');
    assert.match(result,statusPattern(f,'KB.class_profile_details.'+id),id+' status');
    assert.ok(!render(f,'insurer',id,'DISTIL').includes('How it is used in practice'),id+' leakage');
  }
  // The combined 3B + 4 figures quoted from the catastrophe study must agree with the class table they are split against.
  assert.equal(Math.round((7642+64949)/100)/10,72.6);assert.equal(Math.round((53954+284044)/100)/10,338.0);
});

// Depth programme Phase 3, batch 3: Classes C and D, and 2024 class statistics for the captive classes.
test('long-term commercial batch labels the C/D/E cohort and qualifies balance-sheet assets',()=>{
  const f=fixture();
  const expect={classC:[/two-thirds of 2024 reserves were allocated to longevity and financial business/,/not Class C-only figures/,/92 Class C licences with US\$57\.1 billion gross premiums/,/excludes amounts held in segregated accounts/,/four Class C applications approved and four new Class C registrations/,/Enhanced Capital Requirement/,/not reconciled here/],
    classD:[/Class D is a small part of that cohort/,/US\$119 million gross premiums/,/not the section 4EE classification measure/,/no Class D row/,/Total assets \(Classes C, D and E\)/]};
  for(const [id,patterns] of Object.entries(expect)){
    const result=render(f,'insurer',id);
    for(const p of patterns)assert.match(result,p,id+' '+p);
    assert.match(result,statusPattern(f,'KB.class_profile_details.'+id),id+' status');
    assert.ok(!render(f,'insurer',id,'EXECUTE').includes('How it is used in practice'),id+' leakage');
  }
  const stats={class1:/170 Class 1 licences with US\$2\.5 billion/,class2:/253 Class 2 licences with US\$10\.3 billion/,class3:/185 Class 3 licences with US\$19\.1 billion/,classA:/11 Class A licences with US\$1\.9 billion/,classB:/13 Class B licences with US\$291 million/};
  for(const [id,p] of Object.entries(stats))assert.match(render(f,'insurer',id),p,id+' 2024 statistics');
});

// Depth programme Phase 3, batch 4: IIGB and Class E, under the approved IIGB disclosure and the Class E BC-7 constraints.
test('Class E depth content avoids thresholds, cedant profiles and classification ladders (BC-7)',()=>{
  const f=fixture();
  const d=f.data('KB.class_profile_details.classE');
  const added=[...(d.business||[]),...(d.terms||[]),...(d.limits||[]),...d.footprint.slice(1)];
  assert.ok(added.length>=6);
  for(const c of added)assert.ok(!/\$\s?500|500 million|cedant|typical|ladder|registrable as Class E|qualif/i.test(c.text),'BC-7: '+c.text.slice(0,60));
  const result=render(f,'insurer','classE');
  for(const p of [/US\$145\.5 billion gross premiums, the largest of any insurer class/,/not a Class E-only result/,/not the statutory classification measure/,/ten Class E applications approved and six new Class E registrations/])assert.match(result,p);
  assert.match(result,/Conflicting sources/);
  assert.match(result,statusPattern(f,'KB.class_profile_details.classE'));
});
test('IIGB depth content adds context without competing licence counts',()=>{
  const f=fixture();
  const d=f.data('KB.class_profile_details.iigb');
  assert.equal(d.footprint.length,1,'approved 2025 disclosure stays the only footprint claim');
  for(const c of [...d.business,...d.terms,...d.limits.slice(1)])assert.ok(!/\b(seven|eight|7|8)\b/.test(c.text),'count in: '+c.text.slice(0,60));
  const result=render(f,'insurer','iigb');
  for(const p of [/digital assets or cryptocurrency/,/an illustration, not the statutory test/,/Digital Finance Supervision/,/Innovative insurance business/,/no Class IIGB row/])assert.match(result,p);
  assert.match(result,/report does not reconcile the figures/);
  assert.match(result,statusPattern(f,'KB.class_profile_details.iigb'));
});

// Owner instruction (25 Sep 2026): the CI and SPI profiles and their comparison change only with explicit owner approval,
// and never become less deep. Update this fingerprint only as part of an owner-approved CI/SPI change.
test('CI and SPI pilot profiles and comparison are unchanged without owner approval',()=>{
  const f=fixture();
  const pilot=f.data('({profiles:{collateralized:KB.class_profiles.collateralized,spi:KB.class_profiles.spi},comparison:KB.class_profile_comparison})');
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(pilot)).digest('hex'),'a4633f67a60d692b7f04c93ad36f79be5c9406d939563380486aa86b5bdc63d7');
});

// Depth programme sector batch 5: investment business, trust business and corporate service providers.
test('investment, trust and CSP profiles show routes, carried-over claims and dated counts',()=>{
  const f=fixture();
  const expect={
    investment:{roles:['Standard licence','Test licence','Class A registered person','Class B registered person','Non-registrable persons'],patterns:[/54 licensed investment business licensees/,/should not be added together/,/not more than twenty persons at any time/,/section 13\(1\)\(b\)/]},
    trust:{roles:['Unlimited trust licence','Limited trust licence','Exemption routes'],patterns:[/does not authorise acting as sole trustee/,/six new private trust companies in 2025/,/31 March each year/,/Private trust company/]},
    csp:{roles:['Unlimited licence','Limited licence','Exemption routes'],patterns:[/86 CSP licensees/,/exemptions are not counted as licences/,/prudential oversight of corporate service providers/,/Formation agent/,/s\.2\(2\), \(5\)/]}};
  for(const [type,{roles,patterns}] of Object.entries(expect)){
    const result=render(f,type,'');
    for(const r of roles)assert.ok(result.includes('<h4>'+r+'</h4>'),type+' '+r);
    for(const p of patterns)assert.match(result,p,type+' '+p);
    const carried=f.data(`KB.entity_profile_context[${JSON.stringify(type)}].claims.map(c=>c.text)`);
    for(const text of carried)assert.ok(result.includes(escHtml(text)),type+' carried: '+text.slice(0,40));
    assert.match(result,statusPattern(f,`KB.entity_profile_details[${JSON.stringify(type)}]`),type+' status');
    assert.ok(!render(f,type,'','DISTIL').includes('Sub-categories and routes'),type+' leakage');
  }
});

// Depth programme sector batch 6: bank / deposit company, fund administration and MSB.
test('bank, fund administration and MSB profiles keep resolved and conflicting notes intact',()=>{
  const f=fixture();
  const expect={
    bank:{roles:['Banking licence','Deposit company licence','Restricted banking licence'],patterns:[/17 August 2018/,/licensed casinos/,/not by being a smaller bank/,/five banking-sector licensees/,/economic and financial policy/]},
    fundadmin:{roles:[],patterns:[/31 December 2019/,/repealed Part III of the Investment Funds Act 2006/,/21 fund administration licensees/,/Conflicting sources/,/CSP Exemption Order/]},
    msb:{roles:['Licensed activities'],patterns:[/bureau de change/,/31 January 2017/,/one money service business licensee/,/does not apply to an institution licensed under the Banks/]}};
  for(const [type,{roles,patterns}] of Object.entries(expect)){
    const result=render(f,type,'');
    for(const r of roles)assert.ok(result.includes('<h4>'+r+'</h4>'),type+' '+r);
    for(const p of patterns)assert.match(result,p,type+' '+p);
    for(const text of f.data(`KB.entity_profile_context[${JSON.stringify(type)}].claims.map(c=>c.text)`))assert.ok(result.includes(escHtml(text)),type+' carried: '+text.slice(0,40));
    assert.match(result,statusPattern(f,`KB.entity_profile_details[${JSON.stringify(type)}]`),type+' status');
    assert.ok(!render(f,type,'','EXECUTE').includes('Limits of current information'),type+' leakage');
  }
  // The owner-resolved MSB exemption note is carried over exactly (text, citation and status) and no exemption-order detail is added.
  const ctx=f.data("KB.entity_profile_context.msb.claims.find(c=>c.text.includes('owner/legal-resolved'))");
  const det=f.data("KB.entity_profile_details.msb.limits.find(c=>c.text.includes('owner/legal-resolved'))");
  assert.deepEqual(det,ctx);
  assert.ok(!f.data("JSON.stringify(KB.entity_profile_details.msb)").includes('Exemption Order'));
});

// Depth programme sector batch 7: DABA Classes F, M and T (nested records).
test('DABA class profiles distinguish F, M and T and label combined and during-year figures',()=>{
  const f=fixture();
  const expect={classF:[/18 active Class F licences among 36/,/including 22 Class F licences/,/any or all of the listed activities/],
    classM:[/13 active Class M licences/,/including 21 Class M licences/,/expand operations for a limited period/,/not automatic/],
    classT:[/5 active Class T licences/,/including 7 Class T licences/,/test a proof of concept/,/state on its website/,/11 December 2020/]};
  for(const [cls,patterns] of Object.entries(expect)){
    const result=render(f,'daba',cls);
    for(const p of patterns)assert.match(result,p,cls+' '+p);
    for(const p of [/not a year-end register total/,/cover Classes F, M and T together/,/Licensable activities/])assert.match(result,p,cls+' '+p);
    for(const text of f.data(`KB.entity_profile_context.daba.${cls}.claims.map(c=>c.text)`))assert.ok(result.includes(escHtml(text)),cls+' carried: '+text.slice(0,40));
    assert.match(result,statusPattern(f,`KB.entity_profile_details.daba.${cls}`),cls+' status');
  }
  const appeal=f.data("KB.entity_profile_details.daba.classT.limits.find(c=>c.pin==='s.48(1)')");
  assert.deepEqual(appeal,f.data("KB.entity_profile_context.daba.classT.claims.find(c=>c.pin==='s.48(1)')"));
});
test('every selectable non-insurer has a full entity background profile',()=>{
  const f=fixture();
  for(const t of f.data('KB.scopeGroups.nonInsurers')){
    const classes=t==='daba'?f.data('Object.keys(KB.dabaClasses)'):[''];
    for(const c of classes){
      const rec=f.data(`(Object.assign(state,{entityType:${JSON.stringify(t)},entityClass:${JSON.stringify(c)}}),entityProfileRecord(KB.entity_profile_details))`);
      assert.ok(rec&&rec.title&&rec.meta,t+'/'+c+' has a details record');
    }
  }
});

// SBA topic deep-dive (Stage A): overview-only card for Classes C, D and E, built on the shared template.
test('SBA topic profile is schema-valid and follows the evidence and wording rules',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],src=KB.class_profile_sources,t=KB.topic_profiles.sba;
    const claim=(c,label,legal)=>{if(!c?.text||!c.pin||!Array.isArray(c.sources)||!c.sources.length){errors.push(label+' incomplete');return;}for(const s of c.sources)if(!src[s]||!/^https:\\/\\//.test(src[s].url)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(src[s].retrieved))errors.push(label+' source '+s);if(legal&&!c.sources.some(s=>['law','rule'].includes(src[s]?.kind)))errors.push(label+' needs primary law');};
    if(!t||!t.title||!Array.isArray(t.scope)||!t.meta)errors.push('topic shape');
    if(JSON.stringify(t.scope)!==JSON.stringify(['classC','classD','classE']))errors.push('scope');
    for(const k of ['glance','history','purpose','industry','business','distinctions','footprint','misconceptions','limits','horizon'])for(const c of t[k]||[])claim(c,k);
    for(const c of t.qualification)claim(c,'qualification',true);
    for(const s of t.subcategories)for(const c of s.claims)claim(c,'sub '+s.id,s.id==='capabilities');
    for(const term of t.terms){claim(term,'term '+term.term);if(term.usage==='regulatory'&&!term.sources.every(s=>src[s].tier<=2&&!['industry','news'].includes(src[s].kind)))errors.push('regulatory term source');}
    for(const c of [...t.business,...t.terms.filter(x=>x.usage==='market')]){if(/\\b(must|may only|is required to|are required to|mandatory)\\b/i.test(c.text))errors.push('BC-2 '+c.text.slice(0,40));
      if(/\\b(typically|commonly|generally|frequently|usually|often)\\b/i.test(c.text)){const k=c.sources.map(s=>src[s]);if(!k.some(s=>s.tier<=2)&&new Set(k.filter(s=>s.kind==='industry').map(s=>s.publisher)).size<2)errors.push('BC-1 '+c.text.slice(0,40));}}
    for(const c of profileClaimsIn(t))for(const m of c.text.matchAll(/"([^"]+)"/g))if(m[1].split(/\\s+/).length>=15)errors.push('long quote');
    return errors;})()`);
  assert.deepEqual(errors,[]);
});
test('SBA deep-dive renders only in the C/D/E overview and is linked from those backgrounds',()=>{
  const f=fixture();
  for(const cls of ['classC','classD','classE']){
    const result=render(f,'insurer',cls);
    assert.match(result,/id="topic-sba"/,cls);assert.match(result,/Topic deep-dive: Scenario-Based Approach \(SBA\) — context, not requirements/);
    for(const h of ['Approval routes and asset categories','SBA model approval','Asset categories and approvals','Technical capabilities: BMA requirements','Ongoing supervision','What applies (requirements from primary law)','How it differs from related approaches'])assert.ok(result.includes(h),cls+' '+h);
    for(const p of [/105% Liquidity Coverage Ratio/,/10% of the SBA portfolio in aggregate and 0\.5% per asset/,/nine prescribed interest-rate scenarios/,/outsourcing the running, maintenance and management of the SBA model is not allowed/,/31 March 2024/,/Not established/])assert.match(result,p,cls+' '+p);
    assert.match(result,/<a href="#topic-sba">Scenario-Based Approach \(SBA\) deep-dive \(below\)<\/a>/,cls+' link');
    assert.match(result,statusPattern(f,'KB.topic_profiles.sba'),cls+' status');
    for(const text of f.data('profileClaimsIn(KB.topic_profiles.sba).map(c=>c.text)'))assert.ok(result.includes(escHtml(text)),cls+' claim: '+text.slice(0,40));
    for(const mode of ['DISTIL','EXECUTE'])assert.ok(!render(f,'insurer',cls,mode).includes('topic-sba'),cls+' '+mode+' leakage');
  }
  for(const [type,cls] of [['insurer','class1'],['insurer','class3b'],['insurer','class4'],['insurer','spi'],['insurer','collateralized'],['trust',''],['daba','classF']]){
    const result=render(f,type,cls);assert.ok(!result.includes('topic-sba'),type+'/'+cls+' should not show SBA');
  }
});
test('SBA topic is fingerprinted and cannot be imported',()=>{
  const f=fixture();
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.topic_profiles.sba.glance[0].text+=' x';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
  const v=f.data("validateFragment(JSON.stringify({entries:[KB.entries[0]],topic_profiles:{sba:{title:'x'}}}))");
  assert.equal(v.ok,false);assert.ok(v.errors.some(e=>/topic profiles/.test(e)));
});

// 2.10.0 topic deep-dives (CISSA/GSSA, OpRes, PCC) with learning checklists. Owner gates 1–2 approved 27 September 2026.
const NEW_TOPICS=['cissa_gssa','opres','pcc_key_person'];
// 2.12.0: the AI deep-dive (Gate 2 signed off 27 October 2026; agentic addendum accepted 8 December 2026) is checked by the same schema rules.
const AI_TOPIC='ai_responsible_use',AI_SOURCE_IDS=['bma_ai_cp_2026','bma_ai_letter_2026','pipa_2016','pipa_commencement_2024'];
const NEW_SOURCE_IDS=['bma_opres_code_2025','bma_opres_gn_2025','bma_opres_letter_2025','bma_icc_2022','rules_43b_bma','rules_3a_bma','rules_cde_bma','rules_43b_consol','rules_3a_consol','rules_cde_consol','gsr_2011_bma','gsolv_2011_bma','bma_ssa_review_2019','bma_gb_handbook_2024','bma_cp_group_2026','bma_climate_gn_2023','poca_1997','bma_pcc_notice_2026','bma_pcc_notice_dec_2026','bma_pcc_gn_2026','iais_icp_2024','fsb_tprm_2023','bcbs_opres_2021','pra_ss121'];
const ALL_SELECTIONS=f=>[...f.data('Object.keys(KB.insurerClasses)').map(c=>['insurer',c]),...['intermediary','investment','fundadmin','trust','bank','msb','csp'].map(t=>[t,'']),...['classF','classM','classT'].map(c=>['daba',c])];
function topicSection(result,id){const a=result.indexOf(`id="topic-${id}"`);return a<0?'':result.slice(a,result.indexOf('</section>',a));}
test('Pins the reviewed SBA card and 166 entries and preserves the original source register',()=>{
  const f=fixture(),hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.equal(hash(f.data('KB.topic_profiles.sba')),'f58a96143bdd5e09d262b6c9edf6581b27ecc98e986c3e2daa4084f60ef50cd0');
  assert.deepEqual(f.data('KB.topic_profiles.sba.scope'),['classC','classD','classE']);
  assert.equal(hash(f.data('KB.entries')),'52f0d2b90dd8729a59026fd4083c51be28802110c0f43c43bc9f6cd4c9df5916');
  const original=f.data(`Object.fromEntries(Object.entries(KB.class_profile_sources).filter(([id])=>![...${JSON.stringify(NEW_SOURCE_IDS)},...${JSON.stringify(AI_SOURCE_IDS)},'bma_ppp_response_dec_2026'].includes(id)))`);
  assert.equal(Object.keys(original).length,79);assert.equal(hash(original),'80efe0deb00d20d60e080be7b139b8148cc1f7adcc56313989aca5071c0531ff');
});
test('new topic profiles are schema-valid, source-backed and follow the evidence and wording rules',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],src=KB.class_profile_sources,primary=['law','rule','code','notice'];
    const ok=c=>Array.isArray(c.sources)&&c.sources.every(s=>src[s]&&/^https:\\/\\//.test(src[s].url)&&/^\\d{4}-\\d{2}-\\d{2}$/.test(src[s].retrieved)&&[1,2,3,4].includes(src[s].tier));
    for(const id of ${JSON.stringify([...NEW_TOPICS,AI_TOPIC])}){const t=KB.topic_profiles[id];
      if(!t||!t.title||!t.scope||Array.isArray(t.scope)||!t.meta||!t.checklist)errors.push(id+' shape');
      const sc=t.scope;if((sc.insurerClasses||[]).some(c=>!Object.hasOwn(KB.insurerClasses,c))||(sc.entityTypes||[]).some(x=>!KB.scopeGroups.nonInsurers.includes(x))||(sc.dabaClasses||[]).some(c=>!Object.hasOwn(KB.dabaClasses,c)))errors.push(id+' scope tokens');
      if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(t.meta.researched_on)||!(t.meta.review_due>t.meta.researched_on)||!['pending','owner-editorial'].includes(t.meta.approval))errors.push(id+' meta');
      for(const c of profileClaimsIn(t)){
        const link=c.basis==='link';
        if(!link&&(!c.sources.length||!ok(c)))errors.push(id+' source '+(c.id||String(c.text).slice(0,30)));
        if(!link&&!c.pin)errors.push(id+' pin '+(c.id||String(c.text).slice(0,30)));
        if(c.status!==undefined&&!['confirmed','single-source','review-pending','conflicting','not-established'].includes(c.status))errors.push(id+' status');
        for(const m of String(c.text||'').matchAll(/"([^"]+)"/g))if(m[1].split(/\\s+/).length>=15)errors.push(id+' long quote');
      }
      for(const c of t.qualification)if(!c.sources.some(s=>primary.includes(src[s].kind)))errors.push(id+' qualification needs primary law');
      for(const term of t.terms){if(term.usage==='regulatory'&&!term.sources.every(s=>src[s].tier<=2&&!['industry','news','standard'].includes(src[s].kind)))errors.push(id+' regulatory term '+term.term);
        if(term.usage==='statutory'&&!term.sources.some(s=>src[s].kind==='law'))errors.push(id+' statutory term '+term.term);}
      for(const c of t.business||[])if(/\\b(must|may only|is required to|are required to|mandatory)\\b/i.test(c.text))errors.push(id+' BC-2');
    }
    return errors;})()`);
  assert.deepEqual(errors,[]);
});
test('checklist items: requirements cite primary T1 sources, observations are dated, and the schema is valid',()=>{
  const f=fixture();
  const errors=f.data(`(()=>{const errors=[],src=KB.class_profile_sources,owners=CL_OWNER_ORDER,bases=['requirement','expectation','observation','good-practice','link'];
    for(const id of ${JSON.stringify([...NEW_TOPICS,AI_TOPIC])}){const cl=KB.topic_profiles[id].checklist,ids=new Set(),stages=new Set(cl.stages.map(s=>s.id)),facts=new Set((cl.facts||[]).map(x=>x.id));
      if(cl.version!=='1.0'||!cl.intro||!/not a compliance assessment|not evidence/.test(cl.intro))errors.push(id+' intro');
      for(const it of cl.items){
        if(!/^[a-z0-9-]{1,60}$/.test(it.id)||ids.has(it.id))errors.push('id '+it.id);ids.add(it.id);
        if(!stages.has(it.stage)||!bases.includes(it.basis)||!it.text||(it.owner&&!owners.includes(it.owner)))errors.push('fields '+it.id);
        if(it.basis==='requirement'&&(!it.pin||!it.sources.some(s=>src[s]?.tier===1&&['law','rule','code','notice'].includes(src[s].kind))))errors.push('requirement without primary T1 source '+it.id);
        if(it.basis==='observation'&&(!/2019/.test(it.source_date||'')||!it.sources.every(s=>src[s]?.tier===2)))errors.push('undated observation '+it.id);
        if(it.code&&it.basis!=='requirement')errors.push('code flag '+it.id);
        if(it.horizon&&it.basis==='requirement')errors.push('horizon requirement '+it.id);
        for(const e of it.ref_entries||[])if(!KB.entries.some(x=>x.id===e))errors.push('ref '+it.id);
        const a=it.applies||{};for(const k of Object.keys(a.facts||{}))if(!facts.has(k))errors.push('fact '+it.id);
        if((a.classes||[]).some(c=>!Object.hasOwn(KB.insurerClasses,c))||(a.entityTypes||[]).some(x=>x!=='insurer'&&!KB.scopeGroups.nonInsurers.includes(x)))errors.push('applies '+it.id);
      }}
    return errors;})()`);
  assert.deepEqual(errors,[]);
  assert.deepEqual(f.data("['cissa_gssa','opres','pcc_key_person'].map(id=>KB.topic_profiles[id].checklist.items.length)"),[65,100,35]);
  assert.equal(f.run("KB.topic_profiles.pcc_key_person.checklist.items.some(i=>i.id==='pcc-i02')"),false,'dropped at Gate 2');
});
test('each topic card renders only for in-scope profiles and only in the overview, with Code-based scope notes',()=>{
  const f=fixture();
  const cissa=['class3a','class3b','class4','classC','classD','classE'],opresIns=[...cissa,'iigb'];
  for(const [type,cls] of ALL_SELECTIONS(f)){
    const result=render(f,type,cls),label=type+'/'+cls;
    assert.equal(result.includes('id="topic-pcc_key_person"'),true,label+' PCC');
    assert.equal(result.includes('id="topic-ai_responsible_use"'),true,label+' AI');
    assert.equal(result.includes('id="topic-cissa_gssa"'),type==='insurer'&&cissa.includes(cls),label+' CISSA');
    const opres=type==='insurer'?opresIns.includes(cls):type==='daba'?cls==='classF':true;
    assert.equal(result.includes('id="topic-opres"'),opres,label+' OpRes');
    assert.equal(result.includes('id="topic-scope-opres"'),!opres,label+' OpRes scope note');
    for(const mode of ['DISTIL','EXECUTE']){const other=render(f,type,cls,mode);assert.ok(!other.includes('id="topic-'),label+' '+mode+' leakage');assert.ok(!other.includes('Learning checklist ('),label+' '+mode+' checklist leakage');}
  }
  assert.match(render(f,'insurer','class1'),/lists the entities it applies to; this insurer class is not on that list/);
  assert.match(render(f,'daba','classM'),/Class F licence; this licence class is not on that list/);
  f.run("Object.assign(state,{entityType:'investment',entityClass:'',mode:'MAP',task:'',focus:[],facts:{investmentLicence:'other'},study:{}});renderResults(true)");
  const result=f.element('results').innerHTML;assert.ok(!result.includes('id="topic-opres"'));assert.match(result,/does not apply to sandbox or test licences/);
  f.run("Object.assign(state,{facts:{investmentLicence:'unknown'}});renderResults(true)");assert.ok(f.element('results').innerHTML.includes('id="topic-opres"'),'unknown fact never hides a card');
  assert.match(render(f,'insurer','classE','DISTIL'),/A learning checklist for Solvency self-assessment \(CISSA and GSSA\), Operational Resilience and Outsourcing Code, Police Clearance Certificates and Key Person vetting, Responsible use of AI \(BMA proposal\) is available in the regulatory landscape overview\./);
  f.run("Object.assign(state,{entityType:'insurer',entityClass:'classE',mode:'EXECUTE',task:'extension',focus:[],facts:{},study:{}});renderResults(true)");
  assert.match(f.element('results').innerHTML,/Topic deep-dives available in the regulatory landscape overview: Scenario-Based Approach \(SBA\), Solvency self-assessment/);
});
test('topic cards show every claim, a collapsed checklist beneath At a glance, and related links from backgrounds',()=>{
  const f=fixture();
  for(const [id,type,cls] of [['cissa_gssa','insurer','class3b'],['opres','bank',''],['pcc_key_person','daba','classT']]){
    const result=render(f,type,cls),card=topicSection(result,id);
    assert.ok(card,id);assert.match(card,/— context, not requirements/);assert.match(card,/not issued, endorsed or approved by the Bermuda Monetary Authority/);
    const glance=card.indexOf('At a glance'),list=card.indexOf('class="cl-root"'),next=card.indexOf('<details class="profile-disclosure"',list);
    assert.ok(glance>0&&list>glance&&next>list,id+' checklist sits beneath At a glance');
    assert.ok(!/class="cl-root"[^>]*\sopen/.test(card),id+' collapsed');
    for(const text of f.data(`profileClaimsIn(Object.fromEntries(Object.entries(KB.topic_profiles.${id}).filter(([k])=>!['checklist','out_of_scope'].includes(k)))).map(c=>c.text)`))assert.ok(card.includes(escHtml(text)),id+' claim: '+String(text).slice(0,40));
    assert.match(card,statusPattern(f,'KB.topic_profiles.'+id));
    assert.ok(result.includes('<a href="#topic-'+id+'">'),id+' related link');
  }
  const cards=render(f,'insurer','classC');assert.ok(cards.indexOf('id="topic-sba"')<cards.indexOf('id="topic-cissa_gssa"'),'SBA stays first');
});
test('checklist filters, grouping, horizon toggle and Depends on labels follow the study facts',()=>{
  const f=fixture();render(f,'bank','');
  const count=(tid,x)=>f.run(`clItems('${tid}',KB.topic_profiles.${tid}).${x}.length`);
  const shown=count('pcc_key_person','shown');
  assert.match(f.run("renderChecklistBody('pcc_key_person',KB.topic_profiles.pcc_key_person)"),/Depends on: AML\/ATF regulated financial institution\?, Does the application or change involve BMA Key Person vetting\?/);
  f.run("studySetFact('pcc_key_person','amlRfi','no')");
  assert.ok(count('pcc_key_person','hiddenByFacts')>0);assert.ok(count('pcc_key_person','shown')<shown);
  assert.match(f.run("clSummaryText('pcc_key_person',KB.topic_profiles.pcc_key_person)"),/hidden by your study filters/);
  f.run("studySetFact('pcc_key_person','amlRfi','yes');studySetFact('pcc_key_person','keyVetting','yes');studySetFact('pcc_key_person','completeBefore','no')");
  assert.equal(count('pcc_key_person','hiddenByFacts'),0);assert.ok(!/Depends on:/.test(f.run("renderChecklistBody('pcc_key_person',KB.topic_profiles.pcc_key_person)")));
  assert.equal(f.run('state.facts.amlRfi'),undefined,'study facts never enter wizard facts');
  render(f,'insurer','classE');
  const base=count('cissa_gssa','shown');f.run("checklistView('cissa_gssa').bases.observation=true");assert.equal(count('cissa_gssa','shown'),base+8);
  f.run("checklistView('cissa_gssa').horizon=true");assert.equal(count('cissa_gssa','shown'),base+8+3);
  f.run("checklistView('cissa_gssa').bases={requirement:true,expectation:false,observation:false,'good-practice':false};checklistView('cissa_gssa').horizon=false");
  assert.ok(f.data("clItems('cissa_gssa',KB.topic_profiles.cissa_gssa).shown.map(x=>x.item.basis)").every(b=>['requirement','link'].includes(b)),'requirements only');
  for(const group of ['owner','basis','stage']){f.run(`checklistView('cissa_gssa').group='${group}'`);assert.ok(f.run("clGroups('cissa_gssa',KB.topic_profiles.cissa_gssa,clItems('cissa_gssa',KB.topic_profiles.cissa_gssa).shown).length")>1,group);}
  assert.equal(f.data("clItems('cissa_gssa',KB.topic_profiles.cissa_gssa).all.map(i=>i.id)").includes('cissa-f02c'),false,'Class C item hidden for Class E');
  render(f,'insurer','classC');assert.ok(f.data("clItems('cissa_gssa',KB.topic_profiles.cissa_gssa).all.map(i=>i.id)").includes('cissa-f02c'));
});
test('checklist status labels, summaries and exports never use scores, percentages or compliance wording',()=>{
  const f=fixture();render(f,'insurer','classE');
  f.run("studySet('opres','opres-a01','understood');studySet('opres','opres-b01','reviewing');studySet('opres','opres-c01','not-applicable')");
  const chrome=f.run(`[STUDY_STATUSES.map(x=>x[1]).join(' '),CL_BASES.map(x=>x[1]).join(' '),clSummaryText('opres',KB.topic_profiles.opres),clFilterText('opres',KB.topic_profiles.opres),
    clGroups('opres',KB.topic_profiles.opres,clItems('opres',KB.topic_profiles.opres).shown).map(g=>g.label+' '+clReviewed('opres',g.items)).join(' '),clOwnText('opres','opres-a01'),
    checklistCsv('opres',true).split('\\r\\n').slice(0,9).join(' '),clExportRows('opres',KB.topic_profiles.opres,true).map(r=>r.study).join(' ')].join(' | ')`);
  const banned=/\bcompliant\b|\bscore|%|ready to file|\bpassed\b|\bdone\b|\bcomplete\b/i;
  assert.ok(!banned.test(chrome),String(chrome.match(banned)?.[0]));
  assert.match(f.run("clSummaryText('opres',KB.topic_profiles.opres)"),/^3 of \d+ shown items reviewed/);
  assert.deepEqual(f.data('STUDY_STATUSES.map(x=>x[1])'),['Not reviewed','Reviewing','Understood','Not applicable to my study']);
});
test('checklist exports carry the reliance notice, KB version and filters; notes only on request, escaped and injection-safe',()=>{
  const f=fixture();render(f,'insurer','classE');
  f.run(`studySet('opres','opres-a01','understood');studyNote('opres','opres-a01','=HYPERLINK("x") <script>alert(1)</script> private note')`);
  let csv=f.run("checklistCsv('opres',false)");
  for(const p of [/not issued, endorsed or approved by the Bermuda Monetary Authority/,/Knowledge base,v2\.12\.1/,/Filters,"?Shown: Requirements, BMA expectations/,/Your study statuses and notes,Not included/,/Profile,/])assert.match(csv,p);
  assert.ok(!csv.includes('private note'));
  csv=f.run("checklistCsv('opres',true)");assert.match(csv,/Your study status,Your note/);assert.ok(csv.includes(`"'=HYPERLINK(""x"") <script>alert(1)</script> private note"`),'CSV formula prefix neutralised');
  let md=f.run("checklistMarkdown('opres',false)");
  for(const p of [/^# Operational Resilience and Outsourcing Code: learning checklist/,/> Educational study aid only/,/- Knowledge base: v2\.12\.1/,/- Filters: Shown: Requirements, BMA expectations/,/## Scope and dates/])assert.match(md,p);
  assert.ok(!md.includes('private note'));
  md=f.run("checklistMarkdown('opres',true)");assert.ok(md.includes('\\<script\\>')&&!md.includes('<script>'),'markdown escaped');
});
test('notes are escaped in the page and capped at 280 characters without control characters',()=>{
  const f=fixture();render(f,'insurer','class3a');
  f.run("studyNote('cissa_gssa','cissa-a01','<img src=x onerror=alert(1)>'+'a'.repeat(400)+String.fromCharCode(7))");
  const note=f.run("studyNoteText('cissa_gssa','cissa-a01')");assert.equal(note.length,280);assert.ok(!/[\u0000-\u001f]/.test(note));
  const body=f.run("renderChecklistBody('cissa_gssa',KB.topic_profiles.cissa_gssa)");
  assert.ok(body.includes('&lt;img src=x onerror=alert(1)&gt;')&&!body.includes('<img src=x'));assert.match(body,/maxlength="280"/);
  f.run("studyNote('cissa_gssa','cissa-a01','   ')");assert.equal(f.run("studyRecord('cissa_gssa').items['cissa-a01']"),undefined,'empty note and default status leave no record');
});
test('saved bookmarks round-trip checklist state; malformed or foreign study data is rejected or set aside',()=>{
  const f=fixture();f.element('saveModal').close=()=>{};f.element('preparedBy').value='QA';
  render(f,'insurer','classD');
  f.run("studySet('opres','opres-a02','understood');studyNote('opres','opres-a02','Check with CFO');studySetFact('pcc_key_person','amlRfi','yes');confirmSaveAssessment()");
  const saved=JSON.parse(f.values.get('bcn_assessments'));assert.equal(saved.length,1);
  assert.equal(saved[0].inputs.study.opres.items['opres-a02'].s,'understood');assert.equal(saved[0].inputs.study.pcc_key_person.facts.amlRfi,'yes');
  f.run('startWizard()');assert.deepEqual(f.data('state.study'),{});
  f.run(`reopenAssessment(${JSON.stringify(saved[0].id)})`);
  assert.equal(f.run("studyStatus('opres','opres-a02')"),'understood');assert.equal(f.run("studyNoteText('opres','opres-a02')"),'Check with CFO');
  assert.match(f.element('results').innerHTML,/name="cl-opres-opres-a02-s" value="understood"[^>]*checked/);
  const valid=study=>f.run(`validInputs({...state,study:${JSON.stringify(study)}})`);
  assert.equal(valid({opres:{v:'1.0',fp:'0123abcd',items:{'opres-a01':{s:'reviewing',n:'ok',h:'89abcdef'}}}}),true);
  for(const bad of [[],{opres:{v:'1.0',fp:'zz',items:{}}},{opres:{v:'1.0',fp:'0123abcd',items:{'opres-a01':{s:'done'}}}},{opres:{v:'1.0',fp:'0123abcd',items:{'opres-a01':{s:'reviewing',n:'x'.repeat(281)}}}},{opres:{v:'1.0',fp:'0123abcd',items:{},extra:1}},{opres:{v:'1.0',fp:'0123abcd',items:{a:{s:'reviewing',score:5}}}},{pcc_key_person:{v:'1.0',fp:'0123abcd',items:{},facts:{amlRfi:'maybe'}}},{'Bad Topic':{v:'1.0',fp:'0123abcd',items:{}}}])assert.equal(valid(bad),false,JSON.stringify(bad));
  const raw=JSON.stringify([{...saved[0],id:'bad1',inputs:{...saved[0].inputs,study:{opres:{v:'1.0',fp:'0123abcd',items:{'opres-a01':{s:'passed'}}}}}}]);
  f.values.set('bcn_assessments',raw);assert.equal(f.data('getAssessments()').length,0);assert.equal(f.values.get('bcn_assessments'),raw,'malformed data is not overwritten');
  const itemHash=f.run("shortHash(KB.topic_profiles.opres.checklist.items.find(i=>i.id==='opres-a04'))");
  const foreign=[{...saved[0],id:'f1',inputs:{...saved[0].inputs,study:{ghost:{v:'1.0',fp:'0123abcd',items:{}},opres:{v:'1.0',fp:'0123abcd',items:{'opres-zz-99':{s:'understood'},'opres-a03':{s:'reviewing',h:'00000000'},'opres-a04':{s:'reviewing',h:itemHash}}}}}}];
  f.values.set('bcn_assessments',JSON.stringify(foreign));f.run("reopenAssessment('f1')");
  const result=f.element('results').innerHTML;
  assert.match(result,/no longer available \(ghost\) were set aside/);assert.match(result,/no longer exist and were set aside \(opres-zz-99\)/);assert.match(result,/changed since this bookmark was saved \(opres-a03\)/);
  assert.equal(f.run("Object.hasOwn(state.study,'ghost')"),false);assert.match(result,/Changed since this bookmark was saved/);
});
test('printed and screen reports carry the NAV-01 reliance notice, NAV-03 footer, non-affiliation disclaimer and CSP',()=>{
  const f=fixture();
  for(const mode of ['MAP','DISTIL','EXECUTE']){
    const result=render(f,'insurer','classE',mode);
    assert.match(result,/class="callout c-warn print-only"><span><b>Educational information only — not legal or professional advice\.<\/b> Independent project; not issued, endorsed or approved by the Bermuda Monetary Authority\. KB v2\.12\.1/,mode);
    assert.match(f.element('printFooterStyle').textContent,/^@media print\{@page\{@bottom-center\{content:"KB v2\.12\.1 · generated [^"]+ · educational, not advice · not BMA-issued";/,mode);
    assert.match(result,/This Navigator is an independent educational project and is not issued, endorsed or approved by the Bermuda Monetary Authority\./,mode);
  }
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`));
  assert.ok(html.indexOf('Content-Security-Policy')<html.indexOf('<style>'));
  assert.ok(html.includes('<style id="printFooterStyle"></style>'));assert.equal(f.run("printFooterCss('a '+String.fromCharCode(34)+'q'+String.fromCharCode(34)+' '+String.fromCharCode(92)+' b'+String.fromCharCode(10)+'c')"),'@media print{@page{@bottom-center{content:"a \\"q\\" \\\\ b c";font-size:7.5pt;color:#333}}}','footer text is escaped for CSS');
  const map=render(f,'insurer','classE');
  const topics=NEW_TOPICS.map(id=>topicSection(map,id)).join('');assert.ok(topics.length>1000);
  for(const m of topics.matchAll(/<a [^>]*target="_blank"[^>]*>/g))assert.match(m[0],/rel="noopener noreferrer"/);
});
test('OpRes checklist shows the adherence date and the Act-specific legal weight for Code requirements',()=>{
  const f=fixture();
  let card=topicSection(render(f,'bank',''),'opres');assert.match(card,/For this profile: 1 January 2027/);assert.match(card,/BDCA s\.8A\(4\)/);assert.match(card,/Code requirement/);
  card=topicSection(render(f,'trust',''),'opres');assert.match(card,/For this profile: 31 March 2028/);assert.match(card,/have regard to BMA codes of practice/);assert.match(card,/Source scope to confirm/);
  card=topicSection(render(f,'insurer','class4'),'opres');assert.match(card,/comply with applicable BMA codes of conduct/);assert.match(card,/Conflicting sources/);
});
test('published releases from 2.10.0 name their merge and Pages run in CHANGELOG (NAV-20261102-05)',()=>{
  const log=fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8');
  for(const v of ['2.10.0','2.11.0','2.11.1','2.11.2','2.11.3','2.12.0']){
    const at=log.indexOf('## v'+v+' — owner-authorised publication, ');
    assert.ok(at>=0,'v'+v+' is headed as an owner-authorised publication');
    const next=log.indexOf('\n## v',at+1);
    assert.match(log.slice(at,next<0?undefined:next),/\(https:\/\/github\.com\/Dankhisa\/bermuda-compliance-navigator\/actions\/runs\/\d+\)/,'v'+v+' links its Pages run');
  }
});
test('the AI deep-dive follows the signed-off Gate 2 dossier and the agentic addendum, labels the proposal, and hides proposal items by default (2.12.0)',()=>{
  const f=fixture(),t=f.data("KB.topic_profiles.ai_responsible_use"),src=f.data('KB.class_profile_sources');
  assert.equal(t.meta.approval,'owner-editorial','owner approved at Gate 3 on 8 December 2026 (AI-GATE3)');assert.equal(t.meta.review_due,'2027-03-15');
  assert.equal(src.bma_ai_cp_2026.kind,'official');assert.equal(src.pipa_2016.kind,'law');assert.equal(src.pipa_commencement_2024.tier,1);
  assert.deepEqual(t.glance.length,3);assert.equal(t.history.length,4);assert.equal(t.distinctions.length,8);assert.equal(t.misconceptions.length,5);assert.equal(t.terms.length,4);
  const ag=t.subcategories.find(s=>s.id==='agentic').claims.map(c=>c.pin);assert.deepEqual(ag,['Part B para 73','Part B para 74','Part B para 75']);
  assert.ok(t.subcategories.find(s=>s.id==='approach').claims.some(c=>c.pin==='Part B para 38'));
  assert.ok(t.misconceptions.some(c=>c.pin==='Part B para 61'&&/does not require review of every output/.test(c.text)));
  assert.match(t.terms.find(x=>x.term==='Agentic AI').text,/not a legal definition/);
  const items=t.checklist.items;assert.equal(items.length,15);
  assert.deepEqual(items.filter(i=>i.basis==='requirement').map(i=>i.id),['ai-b01','ai-b02','ai-b03','ai-b04','ai-b05']);
  for(const i of items.filter(i=>i.sources.includes('bma_ai_cp_2026')&&i.basis!=='good-practice'))assert.equal(i.horizon,true,i.id+' proposal items are future items');
  assert.ok(items.some(i=>i.id==='ai-c05')&&items.some(i=>i.id==='ai-c06'));
  const text=JSON.stringify(t);assert.ok(!/compl(y|ies|iant) with the (proposal|Guidance Note)/i.test(text));assert.ok(!/effective (on|from) \d/i.test(text),'no effective date for the proposal');
  for(const [type,cls] of [['insurer','classE'],['bank',''],['daba','classT']]){
    const r=render(f,type,cls),s=topicSection(r,'ai_responsible_use');
    assert.match(s,/Topic deep-dive: Responsible use of AI \(BMA proposal\)/);assert.match(s,/not issued, endorsed or approved by the Bermuda Monetary Authority/);assert.match(s,/Owner-approved editorial copy/);assert.match(s,/class="print-only topic-print-pointer">Printed summary\./);
    assert.equal(s.includes('Insurers: every registered person must comply with BMA codes'),true,'insurer claims shown with a label only (AI-GATE2-SCOPE)');
  }
  assert.ok(!render(f,'insurer','classE','DISTIL').includes('id="topic-ai_responsible_use"'));
});
test('rec-bma-act-consult records the July 2025 proposals as in force from 1 January 2026 (2.12.0, REVIEW-2026-1208-BMAACT)',()=>{
  const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='rec-bma-act-consult')");
  assert.equal(e.data.effective,'1 January 2026');assert.equal(e.source.type,'legislation');assert.match(e.source.url,/bermudalaws\.bm/);
  assert.match(e.text,/s\.31\(1A\)\(ae\)/);assert.match(e.text,/\$1,249,000/);assert.ok(!/Pending|monitor for enactment/.test(e.text));
  assert.equal(e.verification,'established');assert.equal(e.last_reviewed,'2026-12-08');assert.equal(e.review_due,'2027-06-08');
});
test('new topics are fingerprinted and cannot be imported locally',()=>{
  const f=fixture();
  assert.equal(f.run("(()=>{const a=JSON.parse(JSON.stringify(activeKB())),b=JSON.parse(JSON.stringify(a));b.topic_profiles.opres.checklist.items[0].text+=' x';return kbFingerprint(a)===kbFingerprint(b)})()"),false);
  const v=f.data("validateFragment(JSON.stringify({entries:[KB.entries[0]],topic_profiles:{opres:{title:'x'}}}))");
  assert.equal(v.ok,false);assert.ok(v.errors.some(e=>/topic profiles/.test(e)));
});
test('Gate 3: new topic cards are owner-approved and print as a summary; the SBA card keeps full print',()=>{
  const f=fixture();
  assert.deepEqual(f.data(`${JSON.stringify(NEW_TOPICS)}.map(id=>KB.topic_profiles[id].meta.approval)`),['owner-editorial','owner-editorial','owner-editorial']);
  const result=render(f,'insurer','classE');
  for(const id of NEW_TOPICS){assert.match(result,new RegExp('<section class="card topic-compact-print" id="topic-'+id+'"'));assert.match(topicSection(result,id),/class="print-only topic-print-pointer">Printed summary\./);assert.match(topicSection(result,id),/Owner-approved editorial copy/);}
  assert.match(result,/<section class="card" id="topic-sba"/);assert.ok(!topicSection(result,'sba').includes('topic-print-pointer'));
  assert.ok(html.includes('.topic-compact-print>details:not(:first-of-type){display:none!important}'));
});
test('the 18 December 2026 notice exempts active Key Persons only from its own date (NAV-20261221-01)',()=>{
 const f=fixture(),facts={amlRfi:'yes',keyVetting:'yes',completeBefore:'no',applicationDate:'2026-12-18'};
 profile(f,'classE',{...facts,activeKeyPerson:'yes'},'EXECUTE','approvedperson');
 assert.match(f.run('pccStatus()'),/^Exemption on the selected facts/);assert.ok(!f.run('relevantFacts()').includes('pccAge'));assert.ok(f.run('relevantFacts()').includes('activeKeyPerson'));assert.ok(!f.run('taskPccCard()').includes('Preparing documents'));
 f.run("state.facts.applicationDate='2026-12-17'");assert.match(f.run('pccStatus()'),/^Applicable on the selected facts/);assert.ok(f.run('relevantFacts()').includes('pccAge'));
 profile(f,'classE',{...facts,activeKeyPerson:'no'},'EXECUTE','approvedperson');assert.match(f.run('pccStatus()'),/^Applicable on the selected facts/);assert.match(f.run('taskPccCard()'),/certified translation/);
 profile(f,'classE',facts,'EXECUTE','approvedperson');assert.match(f.run('pccStatus()'),/^Conditional:.*already an active Key Person/);
 const e=f.data("KB.entries.find(e=>e.id==='gov-key-person-pcc')");assert.ok(!/does not prescribe[^.]*translation/.test(JSON.stringify(e)));
});
test('the BMA Amendment Act 2026 entry separates the dated repeal from the undated rest and excludes insurers from resolution (NAV-20261102-02)',()=>{
 const f=fixture(),e=f.data("KB.entries.find(e=>e.id==='rec-bma-amendment-act-2026')");
 assert.equal(e.verification,'verify');assert.match(e.text,/From 1 January 2027, section 4\(2\) repeals the Fifth Schedule/);assert.match(e.text,/Gazette notice/);assert.match(e.text,/does not include insurers/);
});
test('Insurance Act fee entries name the Fifth Schedule and other sectors keep the Fourth (NAV-20261221-05)',()=>{
 const f=fixture(),names=id=>f.data("(e=>[e.source,...(e.sources||[])].map(s=>s.name))(KB.entries.find(e=>e.id==='"+id+"'))").join('|');
 for(const id of ['rec-fees2026','filing-annual-fee','task-extension','task-controller','conseq-annual-fee','filing-intermediary-fee'])assert.match(names(id),/Fifth Schedule for Insurance Act fees/,id);
 for(const id of ['filing-daba-fee','filing-bank-fee'])assert.match(names(id),/\(Fourth Schedule, BMA Act 1969\)/,id);
});
test('closed consultations are due for review by 31 March 2027 (NAV-20261214-01)',()=>{
 const f=fixture();for(const id of ['rec-cp-resolution-2026','rec-cp-code-group-2026'])assert.equal(f.run("KB.entries.find(e=>e.id==='"+id+"').review_due"),'2027-03-31');
});
test('on a 2028 clock the unsupported-fee-year note also follows the breach trigger',()=>{
 const f=fixture();profile(f,'classE',{applicationDate:'2028-01-04'},'DISTIL','');
 const t=f.run("presentationEntry(KB.entries.find(e=>e.id==='conseq-late-filing')).text");assert.ok(!t.startsWith('FEE YEAR'));assert.match(t,/FEE YEAR NOT SUPPORTED/);
 assert.match(f.run("presentationEntry(KB.entries.find(e=>e.id==='filing-annual-fee')).text"),/^FEE YEAR NOT SUPPORTED/);
});
