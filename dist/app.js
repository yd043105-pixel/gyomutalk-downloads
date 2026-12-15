import {latestRelease,releasesPage,publishedNotes} from './releases.js';
// Local Figma capture only; never load third-party design tools on the public page.
if(location.hostname==='localhost'&&location.hash.startsWith('#figmacapture=')){const script=document.createElement('script');script.src='https://mcp.figma.com/mcp/html-to-design/capture.js';script.async=true;document.head.append(script);}

function setupTabs(selector,onChange){
  const tabs=[...document.querySelectorAll(selector)];
  for(const tab of tabs){
    tab.addEventListener('click',()=>{for(const other of tabs){const active=other===tab;other.setAttribute('aria-selected',String(active));other.tabIndex=active?0:-1;}onChange(tab);});
    tab.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();let i=tabs.indexOf(tab);i=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+tabs.length)%tabs.length;tabs[i].click();tabs[i].focus();});
  }
}

const guides={
  admin:{file:'admin',label:'관리자',steps:[['도입 준비','학교 도입 절차를 확인하고 서버로 쓸 PC, 백업 장치, 운영 책임자를 정합니다.'],['서버 설치와 간편 설정','서버관리자용을 설치하고 학교 정보와 관리자 계정을 넣습니다. 인증서·접속 주소·교내 자동검색이 준비됩니다.'],['약관 확정과 교직원 등록','‘운영 점검’에서 약관·개인정보를 확정하고 교직원을 등록합니다. 등록할 때 사람마다 다른 초기 비밀번호가 만들어지니 ‘안내문 모두 복사’로 전하고, 교사 PC에서 로그인과 메시지 전송을 시험합니다.']]},
  teacher:{file:'teacher',label:'교직원',steps:[['교무톡 설치','관리자가 서버 준비를 마치면 Windows 사용자용 설치파일을 실행합니다.'],['서버 연결과 첫 로그인','‘교내 자동검색’으로 학교 서버를 찾거나 관리자가 알려 준 주소를 넣고, 연결 확인 코드가 같은지 봅니다. 관리자에게 받은 로그인 이름과 초기 비밀번호로 처음 로그인해 개인 비밀번호를 정하면 바로 시작됩니다.'],['조직도에서 시작','받는 사람을 골라 메시지를 보내고, 받은 메시지의 할 일 제안과 파일 제출 요청을 확인합니다.']]}
};
function showGuide(key){
  const guide=guides[key];
  document.querySelector('#steps').replaceChildren(...guide.steps.map(([title,text])=>{const li=document.createElement('li');li.className='step';const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=text;li.append(h,p);return li;}));
  const link=document.querySelector('#manual');link.href=`assets/manuals/${guide.file}.pdf`;link.textContent=`${guide.label} 설명서 PDF ↗`;
  document.querySelector('#guide-panel').setAttribute('aria-labelledby',`guide-${key}`);
}
setupTabs('[data-guide]',tab=>showGuide(tab.dataset.guide));showGuide('teacher');
setupTabs('[data-feature]',tab=>{for(const panel of document.querySelectorAll('.tour-panel'))panel.hidden=panel.id!==tab.getAttribute('aria-controls');});

const dialog=document.querySelector('#screenshot-dialog');
for(const button of document.querySelectorAll('[data-zoom]'))button.addEventListener('click',()=>{const source=button.querySelector('img'),target=document.querySelector('#large-image');target.src=source.currentSrc||source.src;target.alt=source.alt;target.width=Number(source.getAttribute('width'));document.querySelector('#dialog-title').textContent=button.getAttribute('aria-label').replace(' 크게 보기','');dialog.showModal();});
document.querySelector('#close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});

const LABELS={x64:'설치파일 받기'},MAC_LABELS={arm64:'Apple Silicon용 받기',x64:'Intel용 받기'};
function link(text,href,className){const a=document.createElement('a');a.className=className;a.href=href;a.target='_blank';a.rel='noopener';a.textContent=text;return a;}
function renderRelease(product,release){
  const card=document.querySelector(`[data-product="${product}"]`),status=card.querySelector('.release-status'),action=card.querySelector('.download-action');
  status.replaceChildren();action.replaceChildren();
  if(release.version){const strong=document.createElement('strong');strong.textContent=`v${release.version}`;status.append(strong);}
  if(release.state==='ready'){
    status.append('최신 공개 릴리즈');
    for(const [key,file] of Object.entries(release.files)){if(!file)continue;action.append(link((product==='mac'?MAC_LABELS:LABELS)[key],file.url,'button primary'));if(file.checksum)action.append(link('SHA-256 확인값',file.checksum,'checksum'));}
    return;
  }
  // Mac builds are published only as pre-releases until Apple signing and notarization are done.
  if(product==='mac'&&release.state==='empty'){status.append('Apple 서명·공증 전 시험판');action.append(link('GitHub에서 시험판 받기 ↗',releasesPage(product),'button secondary'));return;}
  status.append(release.state==='preparing'?'설치파일 준비 중':release.state==='empty'?'첫 공개 릴리즈 준비 중':'자동 확인 불가');
  action.append(link('릴리즈 확인 ↗',releasesPage(product),'button secondary'));
}
function showPublishedNotes(latest){
  const blocks=[...document.querySelectorAll('.changes [data-version]')],shown=publishedNotes(blocks.map(b=>b.dataset.version),latest);
  blocks.forEach((block,i)=>{block.hidden=!shown[i];});
  const first=blocks.find(b=>!b.hidden);if(!first)return;
  document.querySelector('#changes-heading span').textContent=`${first.dataset.version} · ${first.dataset.date}`;
  document.querySelector('#hero-headline').textContent=first.dataset.headline;
}
let checking=false;
async function checkReleases(force=false){
  if(checking)return;checking=true;const button=document.querySelector('#refresh-releases');button.disabled=true;
  document.querySelector('#release-check').textContent='GitHub 공개 릴리즈를 확인하고 있습니다.';
  const releases=await Promise.all(['server','windows','mac'].map(async product=>{let release;try{release=await latestRelease(product,fetch,{force});}catch{release={state:'unavailable'};}renderRelease(product,release);return release;}));
  const windows=releases[1];if(windows.version){document.querySelector('#hero-version').textContent=`v${windows.version}`;showPublishedNotes(windows.version);}
  document.querySelector('#release-check').textContent=releases.some(r=>r.state==='unavailable')?'일부 릴리즈를 확인하지 못했습니다. GitHub 릴리즈 페이지에서 직접 확인해 주세요.':`확인 완료 · ${new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short'}).format(new Date())}`;
  checking=false;button.disabled=false;
}
document.querySelector('#refresh-releases').addEventListener('click',()=>checkReleases(true));checkReleases();
