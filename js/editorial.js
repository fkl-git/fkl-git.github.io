/* One renderer for dormant HTML pages and live reading rooms. All text is escaped. */
(() => {
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const assetPattern=/^assets\/[\w./%-]+$/;
  function url(value,prefix='./') {
    if(typeof value!=='string')return null;
    if(/^https:\/\/[^\s]+$/i.test(value)||/^mailto:[^\s?]+@[^\s?]+$/i.test(value))return value;
    if(assetPattern.test(value)&&!value.split('/').includes('..'))return prefix+value;
    return null;
  }
  function metadata(e) {
    const tag=value=>value?'<span>'+escape(value)+'</span>':'';
    return tag(e.creator)+tag(e.format)+tag(e.status)+tag(e.readingStatus)+tag(e.visibility==='archived'?'Archive':'')+
      (e.date?'<time datetime="'+escape(e.date)+'">'+escape(e.dateLabel||e.date)+'</time>':tag(e.year))+
      (e.updated&&e.updated!==e.date?'<time datetime="'+escape(e.updated)+'">Updated '+escape(e.updated)+'</time>':'')+tag(e.category);
  }
  function linkMarkup(link,prefix,embedded) {
    const href=url(link.href,prefix);
    if(!href||embedded&&assetPattern.test(link.href))return '';
    const target=embedded&&href.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':'';
    const download=link.kind==='download'&&assetPattern.test(link.href)?' download':'';
    return '<a href="'+escape(href)+'"'+target+download+'>'+escape(link.label)+'</a>';
  }
  function figure(item,prefix,embedded) {
    const src=url(item.src,prefix);
    if(!src||embedded&&assetPattern.test(item.src))return '';
    const caption=[item.caption,item.credit&&'Credit: '+item.credit].filter(Boolean);
    return '<figure><img loading="lazy" decoding="async" src="'+escape(src)+'" alt="'+escape(item.alt)+'">'+
      (caption.length?'<figcaption>'+caption.map(escape).join(' · ')+'</figcaption>':'')+'</figure>';
  }
  function formula(text) {
    // A small safe subset: Unicode notation and optional fraction forms a/b on each side of an equation.
    const tokens=text.match(/[\p{L}\p{N}₀-₉⁰-⁹]+|[^\s]/gu)||[];
    const part=value=>/^\d+(?:[.,]\d+)?$/.test(value)?'<mn>'+escape(value)+'</mn>':
      /^[\p{L}]/u.test(value)?'<mi>'+escape(value)+'</mi>':'<mo>'+escape(value)+'</mo>';
    let markup='';
    for(let i=0;i<tokens.length;i++){
      if(tokens[i+1]==='/'&&tokens[i+2]){
        markup+='<mfrac>'+part(tokens[i])+part(tokens[i+2])+'</mfrac>';i+=2;
      }else markup+=part(tokens[i]);
    }
    return '<p class="math-line"><math display="block" aria-label="'+escape(text)+'"><mrow>'+markup+'</mrow></math></p>';
  }
  function body(entry,all,{prefix='./',embedded=false,edition=false,graph,updates=[]}={}) {
    const headings=entry.blocks?.filter(b=>b.type==='heading')||[];
    const anchor=(id,label,extra='')=>'<a href="#'+escape(id)+'" data-anchor="'+escape(id)+'"'+extra+'>'+label+'</a>';
    const heading=edition?'h2':'h3';
    const subtitle=title=>'<'+heading+'>'+title+'</'+heading+'>';
    const notes=new Map((entry.notes||[]).map((item,i)=>[item.id,{...item,number:i+1}]));
    const noteRefs=new Map();
    const noteRef=value=>escape(value).replace(/\[\^([a-z0-9-]+)\]/g,(original,id)=>{
      const note=notes.get(id);
      if(!note)return original;
      const counter=(noteRefs.get(id)||0)+1;
      noteRefs.set(id,counter);
      return '<sup id="note-ref-'+id+'-'+counter+'">'+anchor('note-'+id,note.number,' aria-label="Footnote '+note.number+'"')+'</sup>';
    });
    let position=0;
    const text=(entry.blocks||[]).map(item=>{
      const content=noteRef(item.text);
      switch(item.type){
        case 'heading':return '<'+heading+' id="section-'+(++position)+'">'+content+'</'+heading+'>';
        case 'question':return '<'+heading+' class="interview-question">'+content+'</'+heading+'>';
        case 'list':
        case 'ordered':{
          const tag=item.type==='list'?'ul':'ol';
          return '<'+tag+'>'+item.items.map(v=>'<li>'+noteRef(v)+'</li>').join('')+'</'+tag+'>';
        }
        case 'quote':return '<blockquote><p>'+content+'</p></blockquote>';
        case 'figure':return figure(item,prefix,embedded);
        case 'math':return formula(item.text);
        case 'table':return '<div class="article-table" role="region" aria-label="'+escape(item.caption||'Data table')+'" tabindex="0"><table>'+
          (item.caption?'<caption>'+escape(item.caption)+'</caption>':'')+'<thead><tr>'+
          item.columns.map(v=>'<th scope="col">'+escape(v)+'</th>').join('')+'</tr></thead><tbody>'+
          item.rows.map(row=>'<tr>'+row.map(v=>'<td>'+noteRef(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
        default:return '<p>'+content+'</p>';
      }
    }).join('');
    const links=(entry.links||[]).map(link=>linkMarkup(link,prefix,embedded)).filter(Boolean);
    const byId=new Map(all.map(e=>[e.id,e]));
    const related=graph?graph.related(entry):(entry.related||[]).map(id=>({entry:byId.get(id)})).filter(r=>r.entry);
    const photos=(entry.media||[]).map(item=>figure(item,prefix,embedded)).join('');
    const journal=entry.section==='currently'?updates.map(u=>{
      const e=byId.get(u.entry);
      return '<li>'+(u.date?'<time datetime="'+escape(u.date)+'">'+escape(u.date)+'</time> ':'')+
        '<strong>'+escape(u.label)+'</strong> <span>'+escape(u.status)+'</span><p>'+escape(u.text)+'</p>'+
        (e?(edition?'<a href="./'+escape(e.slug)+'.html">'+escape(e.title)+'</a>':
          '<button type="button" data-related="'+escape(e.id)+'">'+escape(e.title)+'</button>'):'')+'</li>';
    }).join(''):'';
    return (entry.summary?'<p class="reading-deck">'+escape(entry.summary)+'</p>':'')+
      (entry.keywords?.length?'<p class="reading-keywords">'+entry.keywords.map(escape).join(' · ')+'</p>':'')+
      (headings.length>=3?'<details class="article-contents"><summary>In this article</summary><nav aria-label="In this article"><ul>'+
        headings.map((b,i)=>'<li>'+anchor('section-'+(i+1),escape(b.text))+'</li>').join('')+'</ul></nav></details>':'')+
      text+(photos?'<div class="visual-sequence">'+photos+'</div>':'')+
      (journal?'<section class="article-references">'+subtitle('Recent updates')+'<ol>'+journal+'</ol></section>':'')+
      (notes.size?'<section class="article-references" aria-label="Footnotes">'+subtitle('Notes')+'<ol>'+
        [...notes].map(([id,n])=>'<li id="note-'+escape(id)+'">'+escape(n.text)+
          (noteRefs.has(id)?' '+anchor('note-ref-'+id+'-1','Back to text',' class="footnote-return"'):'')+'</li>').join('')+'</ol></section>':'')+
      (links.length?'<section class="article-references" aria-label="Sources and documents">'+
        subtitle(entry.section==='contact'?'Correspondence':'Sources and documents')+'<ul>'+
        links.map(l=>'<li>'+l+'</li>').join('')+'</ul></section>':'')+
      (entry.citation?'<section class="article-references">'+subtitle('Suggested citation')+'<p>'+escape(entry.citation)+'</p></section>':'')+
      (related.length?'<nav class="article-related" aria-label="Related reading">'+subtitle('Related reading')+'<ul>'+
        related.map(({entry:item,label})=>{
          const title=escape(item.label||item.title);
          const read=edition?'<a href="./'+escape(item.slug)+'.html">'+title+'</a>':
            '<button type="button" data-related="'+escape(item.id)+'">'+title+'</button>';
          const place=edition?'<a class="related-place" href="../index.html#place/'+escape(item.chapter)+'">Visit the building</a>':
            '<button class="related-place" type="button" data-related-place="'+escape(item.chapter)+'">Visit the building</button>';
          return '<li>'+read+' '+(item.chapter!==entry.chapter?place:'')+
            (label?'<small>'+escape(label)+'</small>':'')+'</li>';
        }).join('')+'</ul></nav>':'');
  }
  globalThis.MidnightEditorial={escape,url,metadata,body};
})();
