// fractions.measure generator, and how amounts in twelfths of a cup are written.
import {createRng} from '../rng.js';
import {numberQuestion,choiceQuestion,levelOf} from '../question.js';
import {t} from '../content.en.js';
const PARTS={0:'',2:'⅙',3:'¼',4:'⅓',6:'½',8:'⅔',9:'¾'};
export function amountText(twelfths){const whole=Math.floor(twelfths/12),rest=twelfths%12;return PARTS[rest]===undefined?(whole?whole+' and ':'')+rest+'/12':(whole||!rest?whole:'')+PARTS[rest];}
export const cupText=twelfths=>amountText(twelfths)+(twelfths>12||!twelfths?' cups':' cup');
export function fractionsMeasure(level,seed){
  const L=levelOf(level),rng=createRng('fractions.measure:'+L+':'+seed),skill='fractions.measure',what=rng.pick(['flour','milk','sugar','oats']);
  if(L===1){
    const part=rng.pick([6,4,3]),cups=rng.int(1,part===6?4:2),answer=cups*12/part;
    return numberQuestion({skill,level:L,prompt:t('fractions.p1',{part:cupText(part),cups:cupText(cups*12),what}),answer,format:'count',distractors:[answer+1,cups,answer*2],hints:[t('fractions.h1.fill',{part:cupText(part)}),t('fractions.h2.fill',{n:12/part,part:cupText(part)})]});
  }
  const ask=(card,times,key,extra)=>{
    const answer=card*times,wrong=[card,card*2,card+6,answer+3,answer+6,answer-3,answer+12].filter(v=>v>0&&Number.isInteger(v)&&v!==answer&&PARTS[v%12]!==undefined);
    return choiceQuestion({skill,level:L,prompt:t(key,{card:cupText(card),what,...extra}),correct:cupText(answer),choices:[cupText(answer),...new Set(wrong.map(cupText))].slice(0,5),
      hints:[t('fractions.h1.'+(times===2?'double':times===.5?'half':'more')),times===2?t('fractions.h2.double',{card:cupText(card)}):times===.5?t('fractions.h2.half',{card:cupText(card)}):t('fractions.h2.more',{card:cupText(card),half:cupText(card/2)})]});
  };
  if(L===2)return ask(rng.pick([3,4,6,9,18,15]),2,'fractions.double',{});
  if(L===3)return ask(rng.pick([6,12,18,8,24,30]),.5,'fractions.half',{});
  if(L===4)return ask(rng.pick([6,12,18,24,8]),1.5,'fractions.scale',{from:6,to:9});
  const [times,to]=rng.pick([[1.5,9],[2.5,15]]);return ask(rng.pick([6,12,18,8]),times,'fractions.scale',{from:6,to});
}
