import json,os,sys
R=os.path.dirname(os.path.abspath(__file__))+'/project/'
INK,PINE,MIST,GREY,MARI,LINE='#14231E','#0E3B34','#EEF4F0','#52625B','#F6B73C','#D9E3DD'
F="font-family: Onest, system-ui, sans-serif"
# shared sample data: 196 days of 2027, so every screen agrees
DATA='''
const NAMES=['No added sugar','Walk 8,000 steps','Read 20 pages','In bed by midnight'];
const TODAY=195, RATE=[86,80,72,66];
function hit(c,d){ if(d===TODAY) return c<2; if(d>TODAY) return false; if(d>TODAY-[13,9,5,4][c]) return true; if(d===TODAY-[13,9,5,4][c]) return false; let x=((d+1)*7919+(c+3)*104729)%2147483647; x=(x*48271)%2147483647; x=(x*48271)%2147483647; return x%100<RATE[c]+Math.min(10,d/20); }
function streak(c){ let d=hit(c,TODAY)?TODAY:TODAY-1,n=0; while(d>=0&&hit(c,d)){n++;d--;} return n; }
function level(d){ return [0,1,2,3].filter(c=>hit(c,d)).length; }
const RAMP=['#DFE8E3','#B4DBC3','#6FBB90','#2B9163','#0F5C42'];
function paint(d,c){ if(d>TODAY) return {bg:'#FFFFFF',bd:'#D9E3DD'}; const v=c<0?RAMP[level(d)]:(hit(c,d)?'#1F7F57':RAMP[0]); return {bg:v,bd:d===TODAY?'#D98A00':v}; }
'''
def page(name,title,w,h,body,vals,state='{}',extra='',cls=''):
    html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&display=swap">
<style>
body{{margin:0}}
a{{color:{PINE}}}a:hover{{color:#1F7F57}}
button:focus-visible,a:focus-visible,textarea:focus-visible{{outline:3px solid #D98A00;outline-offset:2px}}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
{extra}
class Component extends DCLogic {{
state = {state};
renderVals() {{
{vals}
}}
}}
</script>
</body>
</html>
'''
    open(R+name+'.dc.html','w').write(html)
def ic(p,s=24,c='currentColor',sw=1.9): return f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0">{p}</svg>'
I=dict(today='<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.8-5"/>',habits='<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',money='<path d="M7 5h10M7 9h10M7 5h3.5a4 4 0 010 8H7l7 6.5"/>',journal='<path d="M5 19l1-4L16.5 4.5l3 3L9 18l-4 1zM14 7l3 3"/>',check='<path d="M5.5 12.5l4.3 4.3 8.7-9.3"/>',plus='<path d="M12 5v14M5 12h14"/>',back='<path d="M15 5l-7 7 7 7"/>',bell='<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5h4"/>')
def nav(on,dark=False):
    out=''
    for k,l,f in [('today','Today','Main'),('habits','Habits','Year'),('money','Money','Money'),('journal','Journal','Journal')]:
        a=k==on
        col=('#FFFFFF' if a else '#A9C4BA') if dark else (PINE if a else GREY)
        out+=f'<a href="{f}.dc.html" style="flex: 1; min-height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-decoration: none; color: {col}; font-size: 12px; font-weight: {700 if a else 500}">{ic(I[k])}<span>{l}</span></a>'
    return f'<nav aria-label="Main" style="display: flex; padding: 6px 12px 12px; border-top: 1px solid {"#2A574E" if dark else LINE}; background: {PINE if dark else "#FFFFFF"}">{out}</nav>'
def phone(inner,n,bg='#FFFFFF',col=INK): return f'<div style="width: 390px; height: 844px; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; background: {bg}; color: {col}; {F}; font-size: 16px; line-height: 1.4">{inner}{n}</div>'
H2=f'margin: 0; font-size: 18px; font-weight: 600'
BTN=f'min-height: 52px; border: 0; border-radius: 14px; background: {PINE}; color: #FFFFFF; font: 600 16px Onest, system-ui, sans-serif; cursor: pointer'
CHECKROW=f'''<sc-for list="{{{{ habits }}}}" as="h" hint-placeholder-count="4"><button type="button" aria-pressed="{{{{ h.on }}}}" onClick="{{{{ h.tap }}}}" style="display: flex; align-items: center; gap: 14px; width: 100%; min-height: 58px; padding: 6px 0; border: 0; border-bottom: 1px solid {LINE}; background: none; color: {INK}; font: 400 16px Onest, system-ui, sans-serif; text-align: left; cursor: pointer"><span style="width: 32px; height: 32px; box-sizing: border-box; border-radius: 10px; border: 2px solid {{{{ h.edge }}}}; background: {{{{ h.fill }}}}; display: flex; align-items: center; justify-content: center; flex-shrink: 0"><sc-if value="{{{{ h.on }}}}" hint-placeholder-val="{{{{ true }}}}">{ic(I['check'],20,'#FFFFFF',2.6)}</sc-if></span><span style="flex: 1; font-weight: 500">{{{{ h.name }}}}</span><span style="font-size: 14px; color: {GREY}">{{{{ h.run }}}}</span></button></sc-for>'''
HV='''const on=this.state.on;
const habits=NAMES.map((name,c)=>{const base=streak(c)-(hit(c,TODAY)?1:0);return {name,on:on[c],fill:on[c]?'#1F7F57':'#FFFFFF',edge:on[c]?'#1F7F57':'#8FA39A',run:(base+(on[c]?1:0))+' days',tap:()=>this.setState({on:on.map((v,i)=>i===c?!v:v)})};});
const n=on.filter(Boolean).length;
const todos=this.state.todos.map((t,i)=>({...t,line:t.done?'line-through':'none',col:t.done?'#52625B':'#14231E',fill:t.done?'#0E3B34':'#FFFFFF',tap:()=>this.setState({todos:this.state.todos.map((x,j)=>j===i?{...x,done:!x.done}:x)})}));
'''
HS="{on:[true,true,false,false],todos:[{t:'Pay electricity bill',done:true},{t:'Send July invoice',done:false},{t:'Call Mummy',done:false}]}"
TODO=f'''<sc-for list="{{{{ todos }}}}" as="t" hint-placeholder-count="3"><button type="button" aria-pressed="{{{{ t.done }}}}" onClick="{{{{ t.tap }}}}" style="display: flex; align-items: center; gap: 14px; width: 100%; min-height: 44px; padding: 0; border: 0; background: none; font: 400 16px Onest, system-ui, sans-serif; color: {{{{ t.col }}}}; text-align: left; cursor: pointer"><span style="width: 20px; height: 20px; margin: 0 6px; box-sizing: border-box; border-radius: 50%; border: 2px solid {PINE}; background: {{{{ t.fill }}}}; flex-shrink: 0"></span><span style="text-decoration: {{{{ t.line }}}}">{{{{ t.t }}}}</span></button></sc-for>'''
def main():
    body=phone(f'''<header style="background: {PINE}; color: #FFFFFF; padding: 28px 24px 24px; display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; justify-content: space-between; align-items: baseline"><h1 style="margin: 0; font-size: 28px; font-weight: 600; line-height: 1.1">Thursday, 15 July</h1><span style="font-size: 14px; color: #BFD6CC">Day 196</span></div>
<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px"><sc-for list="{{{{ week }}}}" as="d" hint-placeholder-count="7"><div style="display: flex; flex-direction: column; gap: 6px; align-items: center; font-size: 13px; color: #DCEAE4"><div style="width: 100%; height: 40px; box-sizing: border-box; border-radius: 10px; background: {{{{ d.bg }}}}; border: 2px solid {{{{ d.bd }}}}"></div><span>{{{{ d.l }}}}</span></div></sc-for></div>
<p style="margin: 0; font-size: 16px">{{{{ summary }}}}</p></header>
<main style="flex: 1; padding: 18px 24px 0; display: flex; flex-direction: column; gap: 12px; overflow: hidden">
<section><h2 style="{H2}">Challenges</h2>{CHECKROW}</section>
<section><div style="display: flex; align-items: center; justify-content: space-between"><h2 style="{H2}">To do today</h2><button type="button" aria-label="Add a to-do" style="width: 44px; height: 44px; border: 0; border-radius: 12px; background: {MIST}; color: {PINE}; display: flex; align-items: center; justify-content: center; cursor: pointer">{ic(I['plus'])}</button></div>{TODO}</section>
<label for="note" style="position: absolute; width: 1px; height: 1px; overflow: hidden">Note for today</label><textarea id="note" placeholder="Add a note for today" style="box-sizing: border-box; width: 100%; height: 48px; flex-shrink: 0; resize: none; border: 0; border-radius: 14px; background: {MIST}; color: {INK}; padding: 12px 16px; font: 400 16px/1.5 Onest, system-ui, sans-serif"></textarea>
</main>''',nav('today'))
    page('Main','Today',390,844,body,HV+'''const g=['#2A574E','#4F8F76','#7DC19E','#B5E3C8','#F0FFF6'];
const week=['M','T','W','T','F','S','S'].map((l,i)=>{const d=TODAY-3+i,v=d===TODAY?n:level(d);return {l,bg:d>TODAY?'transparent':g[v],bd:d===TODAY?'#F6B73C':(d>TODAY?'#2A574E':g[v])};});
const summary=n===4?'All 4 done. Enjoy the evening.':n+' of 4 done today. '+(4-n)+' to go.';
return {habits,todos,week,summary};''',HS,DATA)
def rest():
    # year
    page('Year','Habits: the year',390,844,phone(f'''<main style="flex: 1; padding: 28px 24px 0; display: flex; flex-direction: column; gap: 18px; overflow: hidden">
<div style="display: flex; justify-content: space-between; align-items: center"><h1 style="margin: 0; font-size: 28px; font-weight: 600; line-height: 1.1">2027 so far</h1><button type="button" aria-label="Add a challenge" style="width: 44px; height: 44px; border: 0; border-radius: 12px; background: {MIST}; color: {PINE}; display: flex; align-items: center; justify-content: center; cursor: pointer">{ic(I['plus'])}</button></div>
<div style="display: flex; flex-wrap: wrap; gap: 8px"><sc-for list="{{{{ chips }}}}" as="c" hint-placeholder-count="5"><button type="button" aria-pressed="{{{{ c.on }}}}" onClick="{{{{ c.tap }}}}" style="min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; background: {{{{ c.bg }}}}; color: {{{{ c.col }}}}; font: 500 14px Onest, system-ui, sans-serif; cursor: pointer">{{{{ c.l }}}}</button></sc-for></div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 18px"><sc-for list="{{{{ months }}}}" as="m" hint-placeholder-count="12"><div style="display: flex; flex-direction: column; gap: 5px"><span style="font-size: 13px; font-weight: 600; color: {{{{ m.col }}}}">{{{{ m.name }}}}</span><div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: repeat(6, 11px); gap: 2px"><sc-for list="{{{{ m.days }}}}" as="d" hint-placeholder-count="31"><span style="border-radius: 3px; box-sizing: border-box; background: {{{{ d.bg }}}}; border: 1.5px solid {{{{ d.bd }}}}"></span></sc-for></div></div></sc-for></div>
<div style="display: flex; gap: 28px; padding-top: 14px; border-top: 1px solid {LINE}"><sc-for list="{{{{ facts }}}}" as="f" hint-placeholder-count="3"><div><div style="font-size: 24px; font-weight: 600; line-height: 1.2">{{{{ f.v }}}}</div><div style="font-size: 13px; color: {GREY}">{{{{ f.l }}}}</div></div></sc-for></div>
</main>''',nav('habits')),'''const c=this.state.c;
const chips=['All challenges','No sugar','Walk','Read','Bed by midnight'].map((l,i)=>({l,on:i-1===c,bg:i-1===c?'#0E3B34':'#EEF4F0',col:i-1===c?'#FFFFFF':'#14231E',tap:()=>this.setState({c:i-1})}));
const len=[31,28,31,30,31,30,31,31,30,31,30,31];let d=0;
const months=len.map((n,mi)=>{const off=(4+d)%7,days=[];for(let i=0;i<off;i++)days.push({bg:'transparent',bd:'transparent'});for(let i=0;i<n;i++)days.push(paint(d++,c));return {name:['January','February','March','April','May','June','July','August','September','October','November','December'][mi],days,col:mi===6?'#0E3B34':'#52625B'};});
const ok=x=>c<0?level(x)>=3:hit(c,x);let run=0,best=0,tot=0;for(let x=0;x<=TODAY;x++){if(ok(x)){run++;tot++;best=Math.max(best,run);}else if(x<TODAY)run=0;}
const facts=[{v:run,l:c<0?'days with 3+ done':'days in a row'},{v:best,l:'longest run'},{v:Math.round(tot/(TODAY+1)*100)+'%',l:'of days kept'}];
return {chips,months,facts};''','{c:-1}',DATA)
    # widget
    page('Widget','Home screen widgets',390,844,f'''<div style="width: 390px; height: 844px; box-sizing: border-box; overflow: hidden; position: relative; background: #F7D9A0; {F}; color: {INK}">
<svg aria-hidden="true" width="390" height="844" viewBox="0 0 390 844" style="position: absolute; inset: 0"><circle cx="292" cy="150" r="54" fill="#F6B73C"/><path d="M0 330C90 250 150 300 220 268S340 210 390 250V844H0Z" fill="#8FBFA4"/><path d="M0 450C80 390 180 440 250 400S350 380 390 400V844H0Z" fill="#3F8468"/><path d="M0 640C110 570 200 640 390 560V844H0Z" fill="#0E3B34"/></svg>
<div style="position: relative; padding: 72px 20px 0; display: flex; flex-direction: column; gap: 20px">
<div style="padding: 0 8px 36px"><div style="font-size: 60px; font-weight: 500; line-height: 1">7:12</div><div style="font-size: 17px; margin-top: 8px">Thursday, 15 July</div></div>
<div style="background: #FFFFFF; border-radius: 26px; padding: 18px; display: flex; flex-direction: column; gap: 12px"><div style="display: flex; justify-content: space-between; align-items: baseline"><strong style="font-size: 17px; font-weight: 600">2027</strong><span style="font-size: 14px; color: {GREY}">{{{{ line }}}}</span></div><div role="img" aria-label="Year grid of completed challenges" style="display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 7px); grid-template-columns: repeat(53, minmax(0, 1fr)); gap: 1px"><sc-for list="{{{{ cells }}}}" as="d" hint-placeholder-count="365"><span style="border-radius: 1.5px; box-sizing: border-box; background: {{{{ d.bg }}}}; border: 1px solid {{{{ d.bd }}}}"></span></sc-for></div><div style="display: flex; justify-content: space-between; font-size: 12px; color: {GREY}"><span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Dec</span></div></div>
<div style="background: #FFFFFF; border-radius: 26px; padding: 12px 18px 16px"><sc-for list="{{{{ habits }}}}" as="h" hint-placeholder-count="4"><div style="display: flex; align-items: center; gap: 12px; min-height: 42px"><span style="width: 24px; height: 24px; box-sizing: border-box; border-radius: 8px; border: 2px solid {{{{ h.edge }}}}; background: {{{{ h.fill }}}}; display: flex; align-items: center; justify-content: center"><sc-if value="{{{{ h.on }}}}" hint-placeholder-val="{{{{ true }}}}">{ic(I['check'],15,'#FFFFFF',3)}</sc-if></span><span style="flex: 1; font-size: 16px; font-weight: 500">{{{{ h.name }}}}</span></div></sc-for><a href="Main.dc.html" style="margin-top: 8px; min-height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 14px; background: {PINE}; color: #FFFFFF; text-decoration: none; font-weight: 600">Mark today</a></div>
</div></div>''','''const cells=[];for(let i=0;i<4;i++)cells.push({bg:'transparent',bd:'transparent'});for(let d=0;d<365;d++)cells.push(paint(d,-1));
const habits=NAMES.map((name,c)=>{const o=hit(c,TODAY);return {name,on:o,fill:o?'#1F7F57':'#FFFFFF',edge:o?'#1F7F57':'#8FA39A'};});
return {cells,habits,line:'Day 196, 2 of 4 done'};''','{}',DATA)
    # shared expense
    fld=lambda l,v:f'<div style="display: flex; justify-content: space-between; gap: 16px; align-items: center; min-height: 50px; border-bottom: 1px solid {LINE}"><span style="color: {GREY}">{l}</span><span style="font-weight: 500; text-align: right">{v}</span></div>'
    page('SharedExpense','Expense from a shared screenshot',390,844,phone(f'''<main style="flex: 1; padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 18px">
<div style="display: flex; align-items: center; gap: 8px; margin-left: -12px"><a href="Money.dc.html" aria-label="Back" style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; color: {INK}">{ic(I['back'])}</a><h1 style="margin: 0; font-size: 22px; font-weight: 600">Check this expense</h1></div>
<div style="background: {MIST}; border-radius: 20px; padding: 20px; display: flex; align-items: center; gap: 20px"><div role="img" aria-label="Shared payment screenshot" style="width: 84px; height: 132px; box-sizing: border-box; border-radius: 12px; background: #FFFFFF; border: 1px solid {LINE}; padding: 14px 8px; display: flex; flex-direction: column; align-items: center; gap: 8px; flex-shrink: 0"><span style="width: 28px; height: 28px; border-radius: 50%; background: #1F7F57; display: flex; align-items: center; justify-content: center">{ic(I['check'],18,'#FFFFFF',2.6)}</span><span style="font-size: 15px; font-weight: 600">₹640</span><span style="width: 52px; height: 5px; border-radius: 3px; background: {LINE}"></span><span style="width: 38px; height: 5px; border-radius: 3px; background: {LINE}"></span></div><div><div style="font-size: 44px; font-weight: 600; line-height: 1.05">₹640</div><div style="margin-top: 8px; color: {GREY}">Read from your screenshot. Tap anything to correct it.</div></div></div>
<div>{fld('Paid to','Sharma General Store')}{fld('Account','Savings ••4417')}{fld('When','Today, 6:48 PM')}</div>
<section style="display: flex; flex-direction: column; gap: 10px"><h2 style="{H2}">Category</h2><div style="display: flex; flex-wrap: wrap; gap: 8px"><sc-for list="{{{{ cats }}}}" as="c" hint-placeholder-count="6"><button type="button" aria-pressed="{{{{ c.on }}}}" onClick="{{{{ c.tap }}}}" style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 12px; background: {{{{ c.bg }}}}; color: {{{{ c.col }}}}; font: 500 15px Onest, system-ui, sans-serif; cursor: pointer">{{{{ c.l }}}}</button></sc-for></div></section>
<div style="margin-top: auto; background: {{{{ tone }}}}; border-radius: 16px; padding: 14px 16px; font-size: 15px">{{{{ note }}}}</div>
<a href="Money.dc.html" style="min-height: 54px; display: flex; align-items: center; justify-content: center; border-radius: 14px; background: {PINE}; color: #FFFFFF; font-weight: 600; text-decoration: none">Save expense</a></main>''',''),'''const B=[['Groceries',4500,6000],['Eating out',4300,5000],['Travel',3200,6000],['Bills',9600,12000],['Shopping',2900,6000],['Health',1600,5000]],s=this.state.s;
const cats=B.map((b,i)=>({l:b[0],on:i===s,bg:i===s?'#0E3B34':'#EEF4F0',col:i===s?'#FFFFFF':'#14231E',tap:()=>this.setState({s:i})}));
const b=B[s],t=b[1]+640,p=Math.round(t/b[2]*100),f=x=>'₹'+x.toLocaleString('en-IN');
return {cats,tone:p>=80?'#FDE7B8':'#EEF4F0',note:b[0]+' will be at '+f(t)+' of '+f(b[2])+', or '+p+'%.'+(p>=80?' You’ll get a budget alert.':'')};''','{s:0}')
    cats=[('Bills',9600,12000),('Groceries',5140,6000),('Eating out',4300,5000),('Travel',3200,6000),('Shopping',2900,6000),('Health',1600,5000)]
    inr=lambda n:'₹'+(f'{n:,}')
    def bars(gap=11): return ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px"><div style="display: flex; justify-content: space-between; font-size: 15px"><span style="font-weight: 500">{n}</span><span style="color: {GREY}">{inr(s)} of {inr(b)}</span></div><div style="height: 8px; border-radius: 4px; background: {MIST}; overflow: hidden"><div style="width: {s/b*100:.0f}%; height: 100%; border-radius: 4px; background: {"#D98A00" if s/b>=.8 else "#1F7F57"}"></div></div></div>' for n,s,b in cats)
    page('Money','Money: July budget',390,844,phone(f'''<header style="background: {MARI}; padding: 28px 24px 22px; display: flex; flex-direction: column; gap: 14px"><div style="display: flex; justify-content: space-between; align-items: center"><h1 style="margin: 0; font-size: 18px; font-weight: 600">July budget</h1><a href="SharedExpense.dc.html" aria-label="Add an expense" style="width: 44px; height: 44px; border-radius: 12px; background: {PINE}; color: #FFFFFF; display: flex; align-items: center; justify-content: center">{ic(I['plus'])}</a></div><div><div style="font-size: 48px; font-weight: 600; line-height: 1">₹13,260</div><div style="margin-top: 8px; font-size: 16px">left of ₹40,000, or ₹828 a day</div></div><div style="height: 12px; border-radius: 6px; background: #FBDD9F; overflow: hidden"><div style="width: 67%; height: 100%; background: {PINE}"></div></div></header>
<main style="flex: 1; padding: 20px 24px 0; display: flex; flex-direction: column; gap: 18px; overflow: hidden"><section style="display: flex; flex-direction: column; gap: 11px"><h2 style="{H2}">Categories</h2>{bars()}</section><section><h2 style="{H2}">Spent from</h2><div style="display: flex; justify-content: space-between; gap: 12px; padding-top: 8px"><div><div style="font-size: 18px; font-weight: 600">₹18,240</div><div style="font-size: 13px; color: {GREY}">Savings ••4417</div></div><div><div style="font-size: 18px; font-weight: 600">₹6,900</div><div style="font-size: 13px; color: {GREY}">Card ••9032</div></div><div><div style="font-size: 18px; font-weight: 600">₹1,600</div><div style="font-size: 13px; color: {GREY}">Cash</div></div></div></section></main>''',nav('money')),'return {};')
    page('Journal','Journal at the end of the day',390,844,phone(f'''<main style="flex: 1; padding: 32px 24px 20px; display: flex; flex-direction: column; gap: 22px"><div><h1 style="margin: 0; font-size: 32px; font-weight: 600; line-height: 1.1">How was today?</h1><p style="margin: 10px 0 0; color: #BFD6CC">Thursday, 15 July, 11:30 PM</p></div>
<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px"><sc-for list="{{{{ moods }}}}" as="m" hint-placeholder-count="5"><button type="button" aria-pressed="{{{{ m.on }}}}" onClick="{{{{ m.tap }}}}" style="min-height: 52px; padding: 0; border: 0; border-radius: 14px; background: {{{{ m.bg }}}}; color: {{{{ m.col }}}}; font: 500 14px Onest, system-ui, sans-serif; cursor: pointer">{{{{ m.l }}}}</button></sc-for></div>
<label for="entry" style="font-weight: 600">What happened, and what’s on your mind?</label>
<textarea id="entry" style="flex: 1; margin-top: -10px; box-sizing: border-box; width: 100%; resize: none; border: 0; border-radius: 20px; background: #1B4B42; color: #FFFFFF; padding: 20px; font: 400 17px/1.6 Onest, system-ui, sans-serif">Long day. The client call moved twice and I kept replaying it in my head on the way home.

The walk helped. Left the phone in my pocket and by the second round I had stopped thinking about it.</textarea>
<div style="display: flex; align-items: center; justify-content: space-between; gap: 16px"><span style="font-size: 15px; color: #DCEAE4">Include in my weekly note</span><button type="button" role="switch" aria-checked="{{{{ inc }}}}" aria-label="Include in my weekly note" onClick="{{{{ flip }}}}" style="width: 56px; height: 44px; border: 0; background: none; padding: 6px 0; cursor: pointer"><span style="display: flex; justify-content: {{{{ side }}}}; width: 56px; height: 32px; box-sizing: border-box; padding: 4px; border-radius: 16px; background: {{{{ track }}}}"><span style="width: 24px; height: 24px; border-radius: 50%; background: #FFFFFF"></span></span></button></div>
<a href="WeeklyNote.dc.html" style="min-height: 54px; display: flex; align-items: center; justify-content: center; border-radius: 14px; background: {MARI}; color: {INK}; font-weight: 600; text-decoration: none">Save entry</a></main>''',nav('journal',True),PINE,'#FFFFFF'),'''const moods=['Heavy','Low','Okay','Good','Light'].map((l,i)=>({l,on:i===this.state.m,bg:i===this.state.m?'#FFFFFF':'#1B4B42',col:i===this.state.m?'#0E3B34':'#DCEAE4',tap:()=>this.setState({m:i})}));
const inc=this.state.inc;return {moods,inc,side:inc?'flex-end':'flex-start',track:inc?'#2B9163':'#6B8A80',flip:()=>this.setState({inc:!inc})};''','{m:2,inc:true}')
    mood=[('Mon',2),('Tue',1),('Wed',2),('Thu',3),('Fri',3),('Sat',5),('Sun',4)]
    mb=''.join(f'<div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; font-size: 13px; color: {GREY}"><div style="width: 100%; height: {v*20}px; border-radius: 8px; background: {"#1F7F57" if v>3 else "#8CCBA6" if v==3 else "#C9D6CF"}"></div>{d}</div>' for d,v in mood)
    page('WeeklyNote','Weekly note',390,844,phone(f'''<main style="flex: 1; padding: 20px 24px 0; display: flex; flex-direction: column; gap: 18px; overflow: hidden"><div style="display: flex; align-items: center; gap: 8px; margin-left: -12px"><a href="Journal.dc.html" aria-label="Back" style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; color: {INK}">{ic(I['back'])}</a><span style="color: {GREY}">5 to 11 July</span></div>
<h1 style="margin: 0; font-size: 28px; font-weight: 600; line-height: 1.15">Your mood lifted once the work week ended</h1>
<div role="img" aria-label="Mood by day, lowest on Tuesday and highest on Saturday" style="display: flex; align-items: flex-end; gap: 8px; height: 126px">{mb}</div>
<section style="display: flex; flex-direction: column; gap: 5px"><h2 style="{H2}">What came up</h2><p style="margin: 0">You replayed work conversations on Monday, Tuesday and Wednesday. All three nights you went to bed after midnight.</p></section>
<section style="display: flex; flex-direction: column; gap: 5px"><h2 style="{H2}">What helped</h2><p style="margin: 0">You wrote that walking without your phone “cleared the noise” on Thursday and Saturday.</p></section>
<section style="background: #FDE7B8; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 5px"><h2 style="{H2}">One thing to try</h2><p style="margin: 0">Take a 10-minute walk straight after your last call.</p></section>
<p style="margin: 0; font-size: 13px; color: {GREY}">This is a reflection, not a diagnosis. If things stay heavy, talk to someone you trust or call Tele-MANAS on 14416.</p></main>''',nav('journal')),'return {};')
    side=''.join(f'<a href="{f}" style="min-height: 44px; padding: 0 14px; display: flex; align-items: center; gap: 12px; border-radius: 12px; text-decoration: none; color: #FFFFFF; background: {"#1F574C" if k=="today" else "transparent"}; font-weight: 500">{ic(I[k],22)}{l}</a>' for k,l,f in [('today','Today','Web.dc.html'),('habits','Habits','Year.dc.html'),('money','Money','Money.dc.html'),('journal','Journal','Journal.dc.html')])
    mlab=''.join(f'<span>{m}</span>' for m in 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())
    page('Web','Web app: Today',1360,740,f'''<div style="min-height: 100vh; display: flex; flex-wrap: wrap; background: #FFFFFF; color: {INK}; {F}; font-size: 16px; line-height: 1.4"><nav aria-label="Main" style="flex: 1 0 200px; box-sizing: border-box; background: {PINE}; padding: 32px 16px; display: flex; flex-direction: column; gap: 6px">{side}</nav>
<main style="flex: 999 1 560px; min-width: 0; box-sizing: border-box; padding: 36px 40px 40px; display: flex; flex-direction: column; gap: 32px"><div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px"><h1 style="margin: 0; font-size: 36px; font-weight: 600; line-height: 1.1">Thursday, 15 July</h1><span style="color: {GREY}">Day 196 of 365</span></div>
<section style="background: {MIST}; border-radius: 24px; padding: 24px 28px; overflow-x: auto"><div style="min-width: 680px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; justify-content: space-between; font-size: 13px; color: {GREY}">{mlab}</div><div role="img" aria-label="Year grid of completed challenges" style="display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 16px); grid-template-columns: repeat(53, minmax(0, 1fr)); gap: 3px"><sc-for list="{{{{ cells }}}}" as="d" hint-placeholder-count="365"><span style="border-radius: 4px; box-sizing: border-box; background: {{{{ d.bg }}}}; border: 1.5px solid {{{{ d.bd }}}}"></span></sc-for></div></div></section>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 40px"><section><h2 style="{H2}">Challenges</h2>{CHECKROW}</section>
<section style="display: flex; flex-direction: column; gap: 6px"><h2 style="{H2}">To do today</h2>{TODO}<label for="note" style="{H2}; margin-top: 18px">Note for today</label><textarea id="note" style="box-sizing: border-box; width: 100%; height: 108px; resize: vertical; border: 1px solid #8FA39A; border-radius: 14px; padding: 14px; background: #FFFFFF; color: {INK}; font: 400 16px/1.5 Onest, system-ui, sans-serif">Ask about the September dates before booking anything.</textarea></section>
<section style="display: flex; flex-direction: column; gap: 12px"><h2 style="{H2}">₹13,260 left in July</h2>{bars()}</section></div></main></div>''',HV+'''const cells=[];for(let i=0;i<4;i++)cells.push({bg:'transparent',bd:'transparent'});for(let d=0;d<365;d++){const p=paint(d,-1);if(d===TODAY)p.bg=RAMP[n];cells.push(p);}
return {habits,todos,cells};''',HS,DATA)
def index(names):
    b={}; T=dict(Main='Today',Year='Habits: the year',Widget='Home screen widgets',SharedExpense='Shared screenshot',Money='Money',Journal='Journal, 11:30 PM',WeeklyNote='Weekly note',Web='Web app')
    for i,n in enumerate(names):
        b[n+'.dc.html']=dict(x=0,y=1024,w=1360,h=740,title=T[n],is_interactive=True,expand='fill') if n=='Web' else dict(x=i*470,y=0,w=390,h=844,title=T[n],is_interactive=True)
    notes={"sample":{"x":1440,"y":1024,"w":320,"text":"All names, amounts and entries are made-up sample data."}} if 'Web' in names else {}
    json.dump({"v":3,"createdOnFiles":{"v":1,"at":"2026-12-27T12:00:00Z"},"title":"Habit, money and journal app screens","launch":{"view":"canvas"},"pages":[],"boards":b,"order":list(b),"notes":notes,"designSystems":[]},open(R+'canvas.json','w'),indent=1,ensure_ascii=False)
if __name__=='__main__':
    main()
    if len(sys.argv)>1: rest(); index(['Main','Year','Widget','SharedExpense','Money','Journal','WeeklyNote','Web'])
    else: index(['Main'])
