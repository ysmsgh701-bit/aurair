// Aura IR - Core Logic

// ================================================================
// COMPANY REGISTRY
// ================================================================
const COMPANIES = [
    { id: 'aura',    name: 'AURA',          ticker: null,         simulated: true },
    { id: 'samsung', name: '삼성전자',       ticker: '005930.KS' },
    { id: 'skhynix', name: 'SK하이닉스',     ticker: '000660.KS' },
    { id: 'lges',    name: 'LG에너지솔루션', ticker: '373220.KS' },
    { id: 'kakao',   name: '카카오',         ticker: '035720.KS' },
    { id: 'naver',   name: 'NAVER',          ticker: '035420.KS' },
    { id: 'hyundai', name: '현대차',         ticker: '005380.KS' },
    { id: 'posco',   name: 'POSCO홀딩스',    ticker: '005490.KS' },
];

// ================================================================
// STOCK DATA FETCH  (Yahoo Finance via corsproxy.io)
// ================================================================
async function fetchStockQuote(ticker) {
    const apiUrl   = 'https://query1.finance.yahoo.com/v8/finance/chart/' + ticker + '?interval=1d&range=10d&includePrePost=false';
    const proxyUrl = 'https://corsproxy.io/?' + encodeURIComponent(apiUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
        const res  = await fetch(proxyUrl, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json   = await res.json();
        const result = json.chart.result[0];
        const meta   = result.meta;
        const closes = result.indicators.quote[0].close.filter(v => v != null);
        return {
            price:     meta.regularMarketPrice,
            prevClose: meta.chartPreviousClose || meta.previousClose,
            volume:    meta.regularMarketVolume,
            closes,
        };
    } catch (e) {
        clearTimeout(timer);
        throw e;
    }
}

// ================================================================
// SPARKLINE SVG UPDATE
// ================================================================
function updateSparkline(prices, isUp = true) {
    const lineEl  = document.getElementById('spark-line');
    const fillEl  = document.getElementById('spark-fill');
    const dotEl   = document.getElementById('spark-dot');
    const pulseEl = document.getElementById('spark-pulse-dot');
    if (!lineEl || prices.length < 2) return;

    const W = 400, H = 72, pad = 8;
    const min   = Math.min(...prices);
    const max   = Math.max(...prices);
    const range = max - min || 1;

    const pts = prices.map((p, i) => [
        ((i / (prices.length - 1)) * W).toFixed(1),
        (H - pad - ((p - min) / range) * (H - pad * 2)).toFixed(1),
    ]);

    const color  = isUp ? '#3b82f6' : '#ef4444';
    const gradId = isUp ? 'sparkGrad_up' : 'sparkGrad_dn';
    const lineD  = 'M' + pts.map(p => p.join(',')).join(' L');
    const fillD  = lineD + ' L' + W + ',' + H + ' L0,' + H + ' Z';
    const [lx, ly] = pts[pts.length - 1];

    lineEl.setAttribute('d', lineD);
    lineEl.setAttribute('stroke', color);
    fillEl.setAttribute('d', fillD);
    fillEl.setAttribute('fill', 'url(#' + gradId + ')');
    [dotEl, pulseEl].forEach(el => {
        el.setAttribute('cx', lx);
        el.setAttribute('cy', ly);
        el.setAttribute('fill', color);
    });
}

// ================================================================
// DASHBOARD STOCK REFRESH
// ================================================================
async function refreshDashboardStock(company) {
    const nameEl   = document.getElementById('stock-name');
    const badgeEl  = document.getElementById('stock-badge');
    const priceEl  = document.getElementById('stock-price');
    const changeEl = document.getElementById('stock-change-value');
    const volumeEl = document.getElementById('stock-volume');
    if (!nameEl) return;

    if (company.simulated) {
        nameEl.textContent   = 'AURA Stock Status';
        badgeEl.className    = 'status-badge status-pending';
        badgeEl.textContent  = 'SIMULATED';
        priceEl.textContent  = '45,200';
        changeEl.className   = 'trend-up';
        changeEl.textContent = '▲ 1,200 (2.73%)';
        volumeEl.textContent = '1,240,500';
        updateSparkline([43500, 44200, 43800, 44500, 44800, 44200, 44600, 45000, 44800, 45200], true);
        return;
    }

    nameEl.textContent   = company.name + ' 주가';
    badgeEl.className    = 'status-badge status-pending';
    badgeEl.textContent  = 'LOADING';
    priceEl.textContent  = '불러오는 중...';
    changeEl.textContent = '';
    volumeEl.textContent = '--';

    try {
        const data   = await fetchStockQuote(company.ticker);
        const change = data.price - data.prevClose;
        const pct    = (change / data.prevClose * 100).toFixed(2);
        const isUp   = change >= 0;

        badgeEl.className    = 'status-badge status-live';
        badgeEl.textContent  = 'LIVE';
        priceEl.textContent  = data.price.toLocaleString('ko-KR');
        changeEl.className   = isUp ? 'trend-up' : 'trend-down';
        changeEl.textContent = (isUp ? '▲ ' : '▼ ') + Math.abs(change).toFixed(0) + ' (' + Math.abs(pct) + '%)';
        volumeEl.textContent = data.volume.toLocaleString('ko-KR');
        updateSparkline(data.closes, isUp);
    } catch (err) {
        badgeEl.className     = 'status-badge';
        badgeEl.style.cssText = 'background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid #ef4444';
        badgeEl.textContent   = 'ERROR';
        priceEl.textContent   = '오류';
        changeEl.textContent  = '데이터를 불러올 수 없습니다';
        console.error('[Aura IR] Stock fetch error:', err);
    }
}

// ================================================================
// VIEWS
// ================================================================
const views = {
    dashboard: () => `
        <div class="animate-fade">
            <!-- Top Action Bar -->
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;background:rgba(255,255,255,0.03);padding:1rem 1.5rem;border-radius:16px;border:1px solid var(--glass-border);">
                <div style="display:flex;align-items:center;gap:1rem;">
                    <span style="font-size:0.85rem;color:var(--text-secondary);">트래킹 대상 기업:</span>
                    <select id="company-select" style="background:var(--bg-dark);color:white;border:1px solid var(--glass-border);padding:0.5rem 1rem;border-radius:8px;font-weight:600;cursor:pointer;">
                        ${COMPANIES.map(c => '<option value="' + c.id + '">' + c.name + (c.simulated ? ' (비상장 · 시뮬레이션)' : '') + '</option>').join('')}
                    </select>
                </div>
                <div style="display:flex;gap:1rem;">
                    <div style="text-align:right;">
                        <div style="font-size:0.7rem;color:var(--accent-emerald);font-weight:700;">AI 업무 자동화율</div>
                        <div style="font-size:1.1rem;font-weight:700;">92.4%</div>
                    </div>
                    <div style="text-align:right;border-left:1px solid var(--glass-border);padding-left:1rem;">
                        <div style="font-size:0.7rem;color:var(--accent-blue);font-weight:700;">금주 절감 시간</div>
                        <div style="font-size:1.1rem;font-weight:700;">14.5 hr</div>
                    </div>
                </div>
            </div>

            <!-- Market Ticker Bar -->
            <div style="display:flex;gap:1rem;margin-bottom:1.5rem;overflow-x:auto;padding-bottom:5px;">
                <div class="glass-card" style="flex:1;min-width:160px;padding:0.8rem;display:flex;justify-content:space-between;align-items:center;border-radius:12px;">
                    <span style="font-size:0.75rem;color:var(--text-secondary);">KOSPI</span>
                    <span style="font-weight:700;font-size:0.9rem;">2,642.15 <span class="trend-up" style="font-size:0.7rem;">+1.2%</span></span>
                </div>
                <div class="glass-card" style="flex:1;min-width:160px;padding:0.8rem;display:flex;justify-content:space-between;align-items:center;border-radius:12px;">
                    <span style="font-size:0.75rem;color:var(--text-secondary);">KOSDAQ</span>
                    <span style="font-weight:700;font-size:0.9rem;">852.40 <span class="trend-down" style="font-size:0.7rem;">-0.3%</span></span>
                </div>
                <div class="glass-card" style="flex:1;min-width:160px;padding:0.8rem;display:flex;justify-content:space-between;align-items:center;border-radius:12px;">
                    <span style="font-size:0.75rem;color:var(--text-secondary);">Nasdaq 100 Fut.</span>
                    <span style="font-weight:700;font-size:0.9rem;">18,240.5 <span class="trend-up" style="font-size:0.7rem;">+0.8%</span></span>
                </div>
                <div class="glass-card" style="flex:1;min-width:160px;padding:0.8rem;display:flex;justify-content:space-between;align-items:center;border-radius:12px;">
                    <span style="font-size:0.75rem;color:var(--text-secondary);">USD/KRW</span>
                    <span style="font-weight:700;font-size:0.9rem;">1,342.5 <span class="trend-up" style="font-size:0.7rem;">+2.4</span></span>
                </div>
            </div>

            <!-- Primary Stock View -->
            <div class="glass-card" style="margin-bottom:1.5rem;background:linear-gradient(135deg,rgba(59,130,246,0.1),rgba(0,0,0,0.2));border:1px solid rgba(59,130,246,0.3);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <div style="display:flex;align-items:center;gap:0.8rem;margin-bottom:0.5rem;">
                            <h2 id="stock-name" style="font-size:1.8rem;font-family:'Outfit';">--</h2>
                            <span id="stock-badge" class="status-badge status-pending">LOADING</span>
                        </div>
                        <div style="display:flex;align-items:baseline;gap:1rem;">
                            <span id="stock-price" style="font-size:2.5rem;font-weight:800;">--</span>
                            <span id="stock-change-value" class="trend-up" style="font-size:1.1rem;font-weight:600;"></span>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div style="color:var(--text-secondary);font-size:0.85rem;margin-bottom:0.5rem;">일일 거래량</div>
                        <div style="font-size:1.2rem;font-weight:700;"><span id="stock-volume">--</span> <span style="font-size:0.8rem;color:var(--text-secondary);font-weight:400;">주</span></div>
                    </div>
                </div>
                <!-- Sparkline -->
                <div style="height:72px;margin-top:1.5rem;position:relative;">
                    <svg viewBox="0 0 400 72" preserveAspectRatio="none" style="width:100%;height:100%;">
                        <defs>
                            <linearGradient id="sparkGrad_up" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35"/>
                                <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
                            </linearGradient>
                            <linearGradient id="sparkGrad_dn" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#ef4444" stop-opacity="0.35"/>
                                <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
                            </linearGradient>
                        </defs>
                        <path id="spark-fill" d="" fill="url(#sparkGrad_up)"/>
                        <path id="spark-line" d="" stroke="#3b82f6" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                        <circle id="spark-dot" cx="400" cy="36" r="4" fill="#3b82f6"/>
                        <circle id="spark-pulse-dot" cx="400" cy="36" r="8" fill="#3b82f6" opacity="0.25" class="spark-pulse"/>
                    </svg>
                </div>
            </div>

            <div class="grid">
                <div class="glass-card">
                    <div class="stat-header">
                        <span class="stat-label">AI 뉴스 센티먼트</span>
                        <i data-lucide="brain-circuit" style="color:var(--accent-gold);"></i>
                    </div>
                    <div class="stat-value">긍정 (78%)</div>
                    <div class="stat-label">주요 키워드: <span style="color:var(--text-primary);">실적 개선, 신사업 확장</span></div>
                </div>
                <div class="glass-card">
                    <div class="stat-header">
                        <span class="stat-label">외국인 보유 비중</span>
                        <i data-lucide="globe"></i>
                    </div>
                    <div class="stat-value">32.4%</div>
                    <div class="stat-label"><span class="trend-up">+0.5%</span> 전일 대비</div>
                </div>
                <div class="glass-card">
                    <div class="stat-header">
                        <span class="stat-label">미확인 IR 미팅 건수</span>
                        <i data-lucide="bell" style="color:var(--accent-gold);"></i>
                    </div>
                    <div class="stat-value">3 건</div>
                    <div class="stat-label">최근 1시간 내 1건 추가됨</div>
                </div>
            </div>

            <section class="ai-section">
                <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem;">
                    <i data-lucide="zap" style="color:var(--accent-gold);"></i>
                    AI 전략 제언 (Today's Focus)
                </h3>
                <div class="glass-card" style="line-height:1.6;border-left:4px solid var(--accent-blue);">
                    <p><strong>수급 특이점:</strong> 장 초반 외국인 매수세가 강했으나, 오후 들어 기관 매도 물량이 출회되었습니다. 내일 예정된 경쟁사 실적 발표에 따른 섹터 변동성에 대비가 필요합니다.</p>
                </div>
            </section>
        </div>
    `,

    'ai-content': `
        <div class="animate-fade">
            <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <div>
                    <h1 style="font-size: 2rem; font-family: 'Outfit';">AI 콘텐츠 생성</h1>
                    <p style="color: var(--text-secondary);">실적 발표 및 투자자 미팅을 위한 전략 콘텐츠를 생성합니다.</p>
                </div>
            </header>

            <div class="grid" style="grid-template-columns: 1fr 2fr;">
                <!-- Step-by-Step Control -->
                <div style="display: flex; flex-direction: column; gap: 1rem;">
                    <div class="glass-card" style="border-left: 4px solid var(--accent-blue);">
                        <div style="display: flex; justify-content: space-between; align-items: start;">
                            <div>
                                <div style="font-size: 0.8rem; color: var(--accent-blue); font-weight: 700;">STEP 01</div>
                                <h4 style="margin: 0.5rem 0;">데이터 소스 설정</h4>
                            </div>
                            <span class="status-badge status-live" style="font-size: 0.65rem; padding: 2px 6px;">Auto-Sync ON</span>
                        </div>

                        <div style="display: flex; flex-direction: column; gap: 0.6rem; margin-top: 1rem; padding-bottom: 1rem; border-bottom: 1px solid var(--glass-border);">
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem;">
                                <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                                    <input type="checkbox" checked> 한경 컨센서스 (리포트)
                                </label>
                                <span style="color: var(--text-secondary); font-size: 0.75rem;">12분 전</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem;">
                                <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                                    <input type="checkbox" checked> DART 전자공시
                                </label>
                                <span style="color: var(--text-secondary); font-size: 0.75rem;">실시간</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem;">
                                <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                                    <input type="checkbox" checked> 주요 포털 뉴스 (RSS)
                                </label>
                                <span style="color: var(--text-secondary); font-size: 0.75rem;">5분 전</span>
                            </div>
                        </div>

                        <div style="margin-top: 1rem;">
                            <p style="font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 0.5rem;">내부 자료 수동 추가</p>
                            <button class="btn-primary" style="width: 100%; background: rgba(255,255,255,0.05); border: 1px dashed var(--glass-border); font-size: 0.8rem; padding: 0.6rem;" onclick="alert('파일 탐색기를 엽니다 (PDF, Docx, Xlsx)')">
                                <i data-lucide="plus" style="width: 14px; margin-right: 5px;"></i>
                                파일 업로드
                            </button>
                        </div>
                    </div>

                    <div class="glass-card">
                        <div style="font-size: 0.8rem; color: var(--text-secondary); font-weight: 700;">STEP 02</div>
                        <h4 style="margin: 0.5rem 0;">생성 옵션 설정</h4>
                        <select style="width: 100%; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); color: white; padding: 0.5rem; border-radius: 8px; margin-top: 0.5rem;">
                            <option>공격적인 기관 투자자 모드</option>
                            <option>보수적인 애널리스트 모드</option>
                            <option>신규 개인 투자자 모드</option>
                        </select>
                    </div>

                    <button class="btn-primary" style="width: 100%; padding: 1.2rem;" onclick="alert('AI가 20개의 예상 질문과 방어 논리를 생성 중입니다...')">
                        <i data-lucide="sparkles" style="width: 16px; margin-right: 8px;"></i>
                        전략 Q&A 초안 생성
                    </button>

                    <div class="glass-card" style="margin-top: 1rem; border-left: 4px solid var(--accent-gold);">
                        <div style="font-size: 0.8rem; color: var(--accent-gold); font-weight: 700;">NEW MODULE</div>
                        <h4 style="margin: 0.5rem 0;">팩트북(Factbook) 업데이트</h4>
                        <p style="font-size: 0.75rem; color: var(--text-secondary); line-height: 1.4;">신규 재무 데이터를 기존 팩트북 양식에 맞춰 자동 갱신합니다.</p>
                        <button class="btn-primary" style="width: 100%; background: rgba(251, 191, 36, 0.1); border: 1px solid var(--accent-gold); color: var(--accent-gold); margin-top: 1rem; font-size: 0.8rem;">
                            데이터 연동 실행
                        </button>
                    </div>
                </div>

                <!-- Preview Area -->
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                        <h3>생성 결과 미리보기</h3>
                        <div style="display: flex; gap: 0.5rem;">
                            <span class="status-badge status-pending">Q&A</span>
                            <span class="status-badge" style="background: rgba(59, 130, 246, 0.2); color: var(--accent-blue); border: 1px solid var(--accent-blue);">Factbook</span>
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 1.5rem;">
                        <div style="background: rgba(255,255,255,0.03); padding: 1rem; border-radius: 12px; border: 1px solid var(--glass-border);">
                            <div style="color: var(--accent-emerald); font-size: 0.8rem; font-weight: 700; margin-bottom: 0.5rem;">[팩트북 업데이트 미리보기]</div>
                            <table style="width: 100%; font-size: 0.85rem; color: var(--text-secondary);">
                                <tr><td>매출액 (Revenue)</td><td style="text-align: right; color: var(--text-primary);">45.2B → <span style="color: var(--accent-emerald);">48.7B</span></td></tr>
                                <tr><td>영업이익 (OP)</td><td style="text-align: right; color: var(--text-primary);">3.2B → <span style="color: var(--accent-emerald);">3.8B</span></td></tr>
                            </table>
                            <div style="font-size: 0.7rem; color: var(--text-secondary); margin-top: 0.5rem; text-align: right;">* 12개의 관련 차트 자동 갱신 완료</div>
                        </div>

                        <div style="background: rgba(255,255,255,0.03); padding: 1rem; border-radius: 12px; border: 1px solid var(--glass-border);">
                            <div style="color: var(--accent-gold); font-size: 0.8rem; font-weight: 700; margin-bottom: 0.5rem;">[예상 질문 01]</div>
                            <p style="font-weight: 600;">"최근 경쟁사 A사의 신제품 출시로 인해 시장 점유율 하락 우려가 있는데, 이에 대한 대응 전략은 무엇입니까?"</p>
                            <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">
                                <div style="color: var(--accent-emerald); font-size: 0.8rem; font-weight: 700; margin-bottom: 0.5rem;">[권장 대응 논리]</div>
                                <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;">"당사는 단순 가격 경쟁보다는 하이엔드 시장의 락인(Lock-in) 효과에 집중하고 있습니다. 하반기 예정된 소프트웨어 업데이트를 통해 서비스 차별화를 가속화할 예정이며..."</p>
                            </div>
                        </div>

                        <div style="background: rgba(255,255,255,0.03); padding: 1rem; border-radius: 12px; border: 1px solid var(--glass-border);">
                            <div style="color: var(--accent-gold); font-size: 0.8rem; font-weight: 700; margin-bottom: 0.5rem;">[예상 질문 02]</div>
                            <p style="font-weight: 600;">"영업이익률이 전분기 대비 2%p 하락했습니다. 일회성 비용을 제외하더라도 하락세가 지속될 가능성이 있습니까?"</p>
                            <p style="margin-top: 0.5rem; font-size: 0.85rem; color: var(--text-secondary);">... 분석 중 (데이터 추가 필요)</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    'meeting': `
        <div class="animate-fade">
            <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <div>
                    <h1 style="font-size: 2rem; font-family: 'Outfit';">미팅 인텔리전스</h1>
                    <p style="color: var(--text-secondary);">노션(Notion)에서 복사한 회의록을 붙여넣어 IR 관점으로 요약합니다.</p>
                </div>
            </header>

            <div class="grid" style="grid-template-columns: 1.5fr 1fr;">
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                        <h3>회의록 붙여넣기</h3>
                        <span style="font-size: 0.8rem; color: var(--text-secondary);">Notion Transcript Ready</span>
                    </div>
                    <textarea id="notion-paste" style="width: 100%; height: 350px; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); border-radius: 12px; color: white; padding: 1rem; resize: none; font-size: 0.9rem;" placeholder="여기에 노션 회의록 전문을 붙여넣으세요..."></textarea>
                    <div style="margin-top: 1rem; display: flex; gap: 1rem;">
                        <button class="btn-primary" onclick="alert('AI가 IR 관점의 핵심 요약을 생성 중입니다...')">AI 요약 실행</button>
                        <button class="btn-primary" style="background: transparent; border: 1px solid var(--glass-border);">기록 저장</button>
                    </div>
                </div>

                <div class="glass-card" style="border-left: 4px solid var(--accent-emerald);">
                    <h3 style="margin-bottom: 1rem;">실시간 분석 결과</h3>
                    <div style="font-size: 0.85rem; color: var(--text-secondary);">
                        <p><strong>주요 질문:</strong> 마진 하락 우려 및 공정 자동화 지연</p>
                        <p style="margin-top: 0.5rem;"><strong>대응 논리:</strong> 판가 전이 완료 및 Q4 정상화 예정</p>
                    </div>
                    <button class="btn-primary" style="width: 100%; margin-top: 1.5rem; background: rgba(16, 185, 129, 0.1); color: var(--accent-emerald); border: 1px solid var(--accent-emerald); font-size: 0.8rem;">
                        상세 분석 리포트 다운로드
                    </button>
                </div>
            </div>

            <div class="glass-card" style="margin-top: 2rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                    <h3>회의록 통합 보관함 (Meeting Archive)</h3>
                    <div style="display: flex; gap: 0.5rem;">
                        <div class="ai-input-group" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;">
                            <i data-lucide="search" style="width: 14px;"></i>
                            <input type="text" placeholder="기관명, 키워드 검색...">
                        </div>
                        <button class="btn-primary" style="padding: 0.4rem 1rem; font-size: 0.8rem; background: transparent; border: 1px solid var(--glass-border);">필터</button>
                    </div>
                </div>

                <table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">
                    <thead>
                        <tr style="border-bottom: 1px solid var(--glass-border); color: var(--text-secondary); text-align: left;">
                            <th style="padding: 1rem;">날짜</th>
                            <th style="padding: 1rem;">대상 기관</th>
                            <th style="padding: 1rem;">미팅 성격</th>
                            <th style="padding: 1rem;">핵심 태그</th>
                            <th style="padding: 1rem;">상태</th>
                            <th style="padding: 1rem; text-align: right;">관리</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr style="border-bottom: 1px solid var(--glass-border); cursor: pointer;" onclick="alert('회의록 상세 내용을 불러옵니다.')">
                            <td style="padding: 1rem;">2026.04.26</td>
                            <td style="padding: 1rem; font-weight: 600;">신한투자증권</td>
                            <td style="padding: 1rem;">NDR 미팅</td>
                            <td style="padding: 1rem;">
                                <span style="background: rgba(59,130,246,0.1); color: var(--accent-blue); padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">#배당정책</span>
                                <span style="background: rgba(16,185,129,0.1); color: var(--accent-emerald); padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">#수익성</span>
                            </td>
                            <td style="padding: 1rem;"><span class="status-badge status-live">분석완료</span></td>
                            <td style="padding: 1rem; text-align: right;"><i data-lucide="more-horizontal"></i></td>
                        </tr>
                        <tr style="border-bottom: 1px solid var(--glass-border); cursor: pointer;" onclick="alert('회의록 상세 내용을 불러옵니다.')">
                            <td style="padding: 1rem;">2026.04.25</td>
                            <td style="padding: 1rem; font-weight: 600;">골드만삭스</td>
                            <td style="padding: 1rem;">해외 IR 콜</td>
                            <td style="padding: 1rem;">
                                <span style="background: rgba(59,130,246,0.1); color: var(--accent-blue); padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">#북미진출</span>
                            </td>
                            <td style="padding: 1rem;"><span class="status-badge status-live">분석완료</span></td>
                            <td style="padding: 1rem; text-align: right;"><i data-lucide="more-horizontal"></i></td>
                        </tr>
                        <tr style="border-bottom: 1px solid var(--glass-border); cursor: pointer;" onclick="alert('회의록 상세 내용을 불러옵니다.')">
                            <td style="padding: 1rem;">2026.04.24</td>
                            <td style="padding: 1rem; font-weight: 600;">국민연금 (NPS)</td>
                            <td style="padding: 1rem;">정기 미팅</td>
                            <td style="padding: 1rem;">
                                <span style="background: rgba(251,191,36,0.1); color: var(--accent-gold); padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">#지배구조</span>
                                <span style="background: rgba(59,130,246,0.1); color: var(--accent-blue); padding: 2px 8px; border-radius: 4px; font-size: 0.75rem;">#ESG</span>
                            </td>
                            <td style="padding: 1rem;"><span class="status-badge status-live">분석완료</span></td>
                            <td style="padding: 1rem; text-align: right;"><i data-lucide="more-horizontal"></i></td>
                        </tr>
                    </tbody>
                </table>
                <div style="margin-top: 1.5rem; text-align: center;">
                    <button class="btn-primary" style="background: transparent; border: none; color: var(--text-secondary); font-size: 0.85rem;">과거 기록 더보기 (Total 142건)</button>
                </div>
            </div>
        </div>
    `,

    'market-data': `
        <div class="animate-fade">
            <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <div>
                    <h1 style="font-size: 2rem; font-family: 'Outfit';">시장/수급 트래킹</h1>
                    <p style="color: var(--text-secondary);">HTS/MTS 연동 데이터를 통해 실시간 수급 동향을 모니터링합니다.</p>
                </div>
                <div class="status-badge status-live">Update: 30s ago</div>
            </header>

            <div class="grid" style="grid-template-columns: 2fr 1fr;">
                <div style="display: flex; flex-direction: column; gap: 1.5rem;">
                    <div class="glass-card">
                        <h3 style="margin-bottom: 1.5rem;">외국인/기관 순매수 추이 (5거래일)</h3>
                        <div style="height: 180px; display: flex; align-items: flex-end; gap: 12px; padding: 0 1rem;">
                            <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;">
                                <div style="background: var(--accent-blue); height: 40%; border-radius: 4px;"></div>
                                <div style="background: var(--accent-emerald); height: 55%; border-radius: 4px;"></div>
                                <span style="font-size: 0.7rem; text-align: center; margin-top: 5px; color: var(--text-secondary);">04.20</span>
                            </div>
                            <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;">
                                <div style="background: var(--accent-blue); height: 30%; border-radius: 4px;"></div>
                                <div style="background: var(--accent-emerald); height: 70%; border-radius: 4px;"></div>
                                <span style="font-size: 0.7rem; text-align: center; margin-top: 5px; color: var(--text-secondary);">04.21</span>
                            </div>
                            <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;">
                                <div style="background: var(--accent-blue); height: 60%; border-radius: 4px;"></div>
                                <div style="background: var(--accent-emerald); height: 45%; border-radius: 4px;"></div>
                                <span style="font-size: 0.7rem; text-align: center; margin-top: 5px; color: var(--text-secondary);">04.22</span>
                            </div>
                            <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;">
                                <div style="background: var(--accent-blue); height: 85%; border-radius: 4px;"></div>
                                <div style="background: var(--accent-emerald); height: 30%; border-radius: 4px;"></div>
                                <span style="font-size: 0.7rem; text-align: center; margin-top: 5px; color: var(--text-secondary);">04.23</span>
                            </div>
                            <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;">
                                <div style="background: var(--accent-blue); height: 75%; border-radius: 4px;"></div>
                                <div style="background: var(--accent-emerald); height: 90%; border-radius: 4px;"></div>
                                <span style="font-size: 0.7rem; text-align: center; margin-top: 5px; color: var(--text-secondary);">Today</span>
                            </div>
                        </div>
                    </div>

                    <div class="glass-card">
                        <h3 style="margin-bottom: 1rem;">투자자별 매매동향 (단위: 억)</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">
                            <thead>
                                <tr style="border-bottom: 1px solid var(--glass-border); color: var(--text-secondary); text-align: left;">
                                    <th style="padding: 0.8rem;">구분</th>
                                    <th style="padding: 0.8rem;">자사</th>
                                    <th style="padding: 0.8rem;">경쟁사 A</th>
                                    <th style="padding: 0.8rem;">경쟁사 B</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr style="border-bottom: 1px solid var(--glass-border);">
                                    <td style="padding: 0.8rem;">외국인</td>
                                    <td style="padding: 0.8rem;" class="trend-up">+142.5</td>
                                    <td style="padding: 0.8rem;" class="trend-down">-12.8</td>
                                    <td style="padding: 0.8rem;" class="trend-up">+45.2</td>
                                </tr>
                                <tr style="border-bottom: 1px solid var(--glass-border);">
                                    <td style="padding: 0.8rem;">기관</td>
                                    <td style="padding: 0.8rem;" class="trend-up">+85.1</td>
                                    <td style="padding: 0.8rem;" class="trend-up">+3.4</td>
                                    <td style="padding: 0.8rem;" class="trend-down">-21.5</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 1.5rem;">
                    <div class="glass-card" style="border-top: 4px solid var(--accent-emerald);">
                        <h3>자동화 파이프라인</h3>
                        <div style="margin-top: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
                            <div style="display: flex; align-items: center; gap: 1rem;">
                                <div style="width: 8px; height: 8px; border-radius: 50%; background: var(--accent-emerald); box-shadow: 0 0 10px var(--accent-emerald);"></div>
                                <div style="flex: 1;">
                                    <div style="font-size: 0.85rem;">HTS 데이터 크롤링</div>
                                    <div style="font-size: 0.7rem; color: var(--text-secondary);">OpenAPI Connected</div>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 1rem;">
                                <div style="width: 8px; height: 8px; border-radius: 50%; background: var(--accent-emerald); box-shadow: 0 0 10px var(--accent-emerald);"></div>
                                <div style="flex: 1;">
                                    <div style="font-size: 0.85rem;">뉴스 긍부정 분석</div>
                                    <div style="font-size: 0.7rem; color: var(--text-secondary);">GPT-4o Engine Active</div>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 1rem;">
                                <div style="width: 8px; height: 8px; border-radius: 50%; background: var(--accent-gold); box-shadow: 0 0 10px var(--accent-gold);"></div>
                                <div style="flex: 1;">
                                    <div style="font-size: 0.85rem;">데일리 리포트 발송</div>
                                    <div style="font-size: 0.7rem; color: var(--text-secondary);">Scheduled (익일 08:30)</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="glass-card">
                        <h3>시장 이슈 (AI 요약)</h3>
                        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.8rem; line-height: 1.5;">
                            현재 반도체 공급망 완화 뉴스로 인해 섹터 전반에 매수세 유입 중. 당사 주가는 경쟁사 대비 강한 반등세를 보이며 외국인 비중이 0.2%p 증가함.
                        </p>
                    </div>

                    <div class="glass-card" style="background: rgba(59, 130, 246, 0.05);">
                        <h4 style="font-size: 0.9rem; margin-bottom: 1rem;"><i data-lucide="database" style="width: 14px; margin-right: 5px;"></i>데이터 수집 경로 (Source Map)</h4>
                        <div style="font-size: 0.8rem; display: flex; flex-direction: column; gap: 0.8rem;">
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-secondary);">수급/주가</span>
                                <span style="color: var(--accent-blue);">Broker OpenAPI (Kiwoom)</span>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-secondary);">공시자료</span>
                                <span style="color: var(--accent-blue);">DART Open API</span>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-secondary);">뉴스/리포트</span>
                                <span style="color: var(--accent-emerald);">Web Crawling (Selenium)</span>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span style="color: var(--text-secondary);">인텔리전스</span>
                                <span style="color: var(--accent-gold);">GPT-4o Engine</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    'translation': `
        <div class="animate-fade">
            <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <div>
                    <h1 style="font-size: 2rem; font-family: 'Outfit';">AI 전문 번역</h1>
                    <p style="color: var(--text-secondary);">EBITDA, Guidance 등 IR 전문 용어에 최적화된 고정밀 번역을 제공합니다.</p>
                </div>
                <div class="status-badge status-live">DeepL Pro IR-Model Active</div>
            </header>

            <div class="grid" style="grid-template-columns: 1fr 1fr;">
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                        <h3>Source (Korean)</h3>
                        <span style="font-size: 0.75rem; color: var(--text-secondary);">국문 공시/리포트</span>
                    </div>
                    <textarea style="width: 100%; height: 250px; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); border-radius: 12px; color: white; padding: 1rem; resize: none; font-size: 0.9rem;" placeholder="번역할 내용을 입력하세요..."></textarea>
                </div>
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                        <h3>Target (English)</h3>
                        <span style="font-size: 0.75rem; color: var(--accent-blue);">IR Specialized English</span>
                    </div>
                    <div style="width: 100%; height: 250px; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border); border-radius: 12px; color: var(--text-secondary); padding: 1rem; font-size: 0.9rem; line-height: 1.6;">
                        <span style="color: #60a5fa;">[AI 번역 예시]</span><br>
                        "당사의 올해 가이던스는 전년 대비 15% 성장을 목표로 합니다."<br>
                        → "Our <strong>annual guidance</strong> targets a <strong>15% year-on-year growth</strong>."
                    </div>
                </div>
            </div>

            <div class="grid" style="grid-template-columns: 2fr 1fr; margin-top: 2rem;">
                <div class="glass-card" style="display: flex; gap: 2rem; align-items: center;">
                    <div>
                        <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 0.5rem;">최적화 엔진</div>
                        <select style="background: var(--bg-dark); color: white; border: 1px solid var(--glass-border); padding: 0.5rem; border-radius: 8px; font-size: 0.85rem;">
                            <option>DeepL Pro + IR Specialized LLM (추천)</option>
                            <option>Pure DeepL Pro (속도 중심)</option>
                            <option>GPT-4o Finance Optimized</option>
                        </select>
                    </div>
                    <div>
                        <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 0.5rem;">번역 톤앤매너</div>
                        <select style="background: var(--bg-dark); color: white; border: 1px solid var(--glass-border); padding: 0.5rem; border-radius: 8px; font-size: 0.85rem;">
                            <option>Professional & Formal</option>
                            <option>Neutral & Technical</option>
                            <option>Concise (News Release)</option>
                        </select>
                    </div>
                </div>

                <div class="glass-card" style="border: 1px solid var(--accent-emerald); background: rgba(16, 185, 129, 0.05);">
                    <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--accent-emerald); font-weight: 700; font-size: 0.85rem;">
                        <i data-lucide="shield-check" style="width: 16px;"></i>
                        Enterprise Privacy Active
                    </div>
                    <p style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.5rem;">입력 데이터는 즉시 휘발되며 AI 학습에 절대 사용되지 않습니다.</p>
                </div>
            </div>

            <div style="display: flex; justify-content: center; margin-top: 2rem; gap: 1rem;">
                <button class="btn-primary" style="padding: 1rem 3rem;">AI 전문 번역 실행</button>
                <button class="btn-primary" style="background: transparent; border: 1px solid var(--glass-border);">용어집(Glossary) 관리</button>
            </div>
        </div>
    `,
};

// ================================================================
// DASHBOARD INIT
// ================================================================
function initDashboard() {
    const select = document.getElementById('company-select');
    if (!select) return;

    select.addEventListener('change', () => {
        const company = COMPANIES.find(c => c.id === select.value) || COMPANIES[0];
        refreshDashboardStock(company);
    });

    refreshDashboardStock(COMPANIES[0]);
}

// ================================================================
// ROUTER
// ================================================================
function renderView(viewName) {
    const container = document.getElementById('main-view');
    const view = views[viewName];
    container.innerHTML = (typeof view === 'function' ? view() : view) || '<h1>View not found: ' + viewName + '</h1>';

    if (window.lucide) window.lucide.createIcons();

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });

    if (viewName === 'dashboard') initDashboard();
}

// ================================================================
// BOOTSTRAP
// ================================================================
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => renderView(item.dataset.view));
    });
    renderView('dashboard');
});
