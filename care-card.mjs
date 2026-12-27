// The 18+ "referee's card": a visible reminder on the home page, the slip builder and the odds pages.
export const careFor = (file) => (/^(index|ai-betting-assistant|(2|3|5|10)-odds-predictions)\.html$/.test(file) ? (file === 'ai-betting-assistant.html' ? '' : GUIDE) + CARD : '');
const GUIDE = '<p><a href="ai-betting-assistant.html">Build your own slip</a> or <a href="how-to-use-slip-builder.html">read the slip builder guide</a>.</p>';
const CARD = `<style>
.sgc{display:flex;gap:18px;align-items:flex-start;margin:28px 0;padding:20px;border:2px solid var(--ink);border-radius:12px}
.sgc-y{flex:none;width:68px;height:96px;border-radius:8px;background:#ffcf00;color:#161616;display:flex;align-items:center;justify-content:center;font:700 26px H,Lora,serif;transform:rotate(-8deg);box-shadow:4px 5px 0 rgba(0,0,0,.18)}
.sgc h2{margin:0 0 8px;padding:0;border:0}.sgc ul{margin:0 0 10px;padding-left:18px}.sgc li{margin:4px 0}.sgc a{display:inline-block;padding:10px 0;font-weight:700}
</style><aside class="sgc" aria-label="18+ and safer gambling"><div class="sgc-y">18+</div><div><h2>Stay in control</h2><ul><li>Stake only what you can afford to lose.</li><li>Set your limit before you start.</li><li>Never chase a loss.</li><li>Stop when it stops being fun.</li></ul><a href="responsible-gambling.html">Get help and set limits ›</a></div></aside>`;
