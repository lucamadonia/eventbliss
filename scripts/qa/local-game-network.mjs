// Eight seconds of silence. Exercise playback and buzzer controls without fetching songs.
export function silentClip() {
  const size = 8000 * 8;
  const data = Buffer.alloc(44 + size, 128);
  data.write('RIFF', 0); data.writeUInt32LE(size + 36, 4);
  data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(8000, 24); data.writeUInt32LE(8000, 28);
  data.writeUInt16LE(1, 32); data.writeUInt16LE(8, 34);
  data.write('data', 36); data.writeUInt32LE(size, 40);
  return data;
}

/** Read-only synthetic content fixtures; no external request is sent. */
export async function installLocalGameNetwork(page, base, { silentMedia = false } = {}) {
  const blocked = new Set();
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = request.url();
    if (silentMedia && request.resourceType() === 'media') {
      void request.respond({status:200,contentType:'audio/wav',body:silentClip()});
      return;
    }
    if (url.startsWith(base + '/') || /^(data:|blob:)/.test(url)) { void request.continue(); return; }
    blocked.add(new URL(url).origin);
    const headers = {'access-control-allow-origin': base, 'access-control-allow-headers': '*', 'access-control-allow-methods':'GET, OPTIONS', 'content-type':'application/json'};
    if (request.method() === 'OPTIONS') { void request.respond({status: 200, headers, body: ''}); return; }
    if (silentMedia && url.includes('/functions/v1/ohrwurm-preview')) {
      void request.respond({status:200,headers,body:JSON.stringify({previewUrl:base+'/qa/silent.wav'})});
      return;
    }
    if (request.method() !== 'GET') { void request.abort(); return; }
    let body;
    if (url.includes('/rest/v1/closeenough_questions')) body = Array.from({length: 10}, (_, index) => ({
      id:`qa-question-${index}`, name_i18n:{de:'Test',en:'Test'},
      question_i18n:{de:'Wie viele Seiten haben drei Quadrate zusammen?',en:'How many sides do three squares have in total?'},
      frame_key:'custom', answer:12, unit_key:'count', category:'alltag', tolerance_pct:10,
      as_of_year:null,difficulty:1,source_label:'Local QA fixture',source_url:null,
    }));
    if (url.includes('/rest/v1/pixel_images')) body = [{id:'qa-image',image_path:'/images/games/bomb.webp',answers:{de:'Bombe',en:'Bomb'},aliases:[],category:'filme',difficulty:1,credit:'Local QA fixture',source_url:null}];
    if (body) void request.respond({status:200,headers,body:JSON.stringify(body)});
    else void request.abort();
  });
  return blocked;
}
