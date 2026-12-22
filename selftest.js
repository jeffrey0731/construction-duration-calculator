/* 工期定额计算器自检：jsdom 驱动真实 DOM 交互 */
const fs = require('fs');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync('工期定额计算器.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously' });
const { document } = dom.window;

const $ = id => document.getElementById(id);
const txt = () => $('output').textContent.replace(/\s+/g, ' ');
const big = () => document.querySelector('.total .big')?.textContent || '';
const click = () => $('calcBtn').click();
const setSel = (id, v) => { $(id).value = v; $(id).dispatchEvent(new dom.window.Event('change')); };
const setNum = (id, v) => { $(id).value = String(v); };
const radio = (box, v) => {
  const lab = [...document.querySelectorAll(`#${box} label`)].find(l => l.dataset.v === String(v));
  lab.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
};

let pass = 0, fail = 0;
function check(name, cond, got) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}  → ${got}`); }
}
function section(s) { console.log(`\n== ${s} ==`); }

section('1. 默认状态（永州案例）');
click();
check('定额总工期 345 天', big() === '345 天', big());
check('地下 50 天（独立柱基/3000以内档）', txt().includes('3000以内 档 → 50 天'), txt());
check('地上 295 天（剪力墙/12以下/20000以内）', txt().includes('20000以内 档 → 295 天'), txt());
check('压缩下限 276 天', txt().includes('最短工期：276 天'), txt());

section('2. 地区类别切换');
radio('zoneRadios', 1); click();
check('Ⅱ类 → 地下55+地上315=370天', big() === '370 天', big());
radio('zoneRadios', 2); click();
check('Ⅲ类 → 地下60+地上340=400天', big() === '400 天', big());
radio('zoneRadios', 0); click();

section('3. 地下工程三种模式');
radio('ugRadios', 'has'); click();
check('有地下室1层/2637.61→3000以内/105天', txt().includes('3000以内 档 → 105 天') && big() === '400 天', big() + ' | ' + txt());
setSel('bLevel', 'b2'); click();
check('地下室2层/2637.61→4000以内135天→430天', txt().includes('4000以内 档 → 135 天') && big() === '430 天', big());
radio('ugRadios', 'skip'); click();
check('不计地下 → 295天', big() === '295 天', big());
radio('ugRadios', 'none'); click();

section('4. 面积档位边界（以内含本数）');
setNum('firstArea', 3000); click();
check('首层=3000 落3000以内（50天）', txt().includes('3000以内 档 → 50 天'), txt());
setNum('firstArea', 3000.01); click();
check('首层=3000.01 落4000以内（59天）', txt().includes('4000以内 档 → 59 天') && big() === '354 天', big());
setNum('firstArea', 2637.61); click();
setNum('upArea', 20000); click();
check('地上=20000 落20000以内（295天）', txt().includes('20000以内 档 → 295 天'), txt());
setNum('upArea', 20000.01); click();
check('地上=20000.01 落20000以外（345天）', txt().includes('20000以外 档 → 345 天') && big() === '395 天', big());
setNum('upArea', 19955.69); click();

section('5. 层数档位边界');
setNum('floors', 12); click();
check('12层落12以下档', txt().includes('12 层 → 12以下 档'), txt());
setNum('floors', 13); click();
check('13层落16以下档（325天）', txt().includes('13 层 → 16以下 档') && txt().includes('325 天'), txt());
setNum('floors', 11); click();

section('6. 调整系数');
setSel('decor', '1.20'); click();
check('高级装修 ×1.20 → 50+354=404天', big() === '404 天', big());
setSel('decor', '0.95'); click();
check('低于一般 ×0.95 → 50+280.25=331天', big() === '331 天', big());
setSel('decor', '1'); click();
$('composite').checked = true; click();
check('钢-混组合 ×1.10 → 50+324.5=375天', big() === '375 天', big());
$('composite').checked = false; click();

section('7. 装配式与装配率');
setSel('use', 'residential');
setSel('structure', 'prefabricated'); click();
check('居住装配式50%/12层/20000以内=275天 → 325天', big() === '325 天', big());
setSel('ratio', '0.90'); click();
check('装配率70% ×0.90 → 50+247.5=298天', big() === '298 天', big());
check('装配率系数已显示', txt().includes('装配率系数×0.9'), txt().slice(0, 220));
setSel('ratio', '1');

section('8. 用途/结构切换');
setSel('use', 'office');
check('办公默认结构=框架', $('structure').value === 'frame', $('structure').value);
click();
check('办公框架/12层/20000以内=380 → 430天', big() === '430 天', big());
setSel('structure', 'shear'); click();
check('办公剪力墙同档=330 → 380天', big() === '380 天', big());
setSel('use', 'residential');
check('切回居住默认结构=剪力墙', $('structure').value === 'shear', $('structure').value);
click();

section('9. 压缩工期分档与临界值');
click();
check('未填计划工期 → 无校验块', !txt().includes('计划工期校验'), txt());
setNum('planDays', 345); click();
check('不压缩 → 合规提示', txt().includes('计划工期未压缩'), txt());
setNum('planDays', 300); click();
check('压缩13% → 1.10系数', txt().includes('压缩 10%~15%') && txt().includes('1.10'), txt());
setNum('planDays', 280); click();
check('压缩18.8% → 1.15系数', txt().includes('压缩 15%~20%') && txt().includes('1.15'), txt());
setNum('planDays', 275); click();
check('压缩20.3% → 超20%红色告警', txt().includes('超20%') && txt().includes('任意压缩合理工期'), txt());
setNum('planDays', 276); click();
check('压缩恰好20% → 不得判为超20%（浮点边界）', !txt().includes('超20%'), txt());

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
