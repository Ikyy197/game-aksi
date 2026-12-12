// Pengendali antarmuka DOM: Main Menu, Deploy Hero/Stage, Armory, Bestiary, Draft, Chest, Pause & Ringkasan

import {
  HEROES, WEAPONS, PASSIVES, ENEMIES, STAGES, ARMORY_UPGRADES,
  MAX_ACTIVE_WEAPONS, MAX_PASSIVES,
} from './config.js';
import { audio } from './audio.js';
import { saveMeta, applyUpgradeSelection, canEvolveWeapon, getPassiveLevel, getWeaponState } from './state.js';

export class UIController {
  constructor(meta, handlers) {
    this.meta = meta;
    this.handlers = handlers;
    this.selectedHero = meta.unlockedHeroes[0] || 'vanguard';
    this.selectedStage = 'neon_grid';
    this.banishMode = false;
    this.bindStaticButtons();
    this.refreshMenu();
  }

  // Menghubungkan tombol navigasi modal statis
  bindStaticButtons() {
    const show = (id, visible) => document.getElementById(id)?.classList.toggle('hidden', !visible);

    document.getElementById('btnOpenDeploy')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalMainMenu', false);
      show('modalDeploy', true);
      this.renderDeploy();
    });
    document.getElementById('btnBackFromDeploy')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalDeploy', false);
      show('modalMainMenu', true);
      this.refreshMenu();
    });
    document.getElementById('btnStartRun')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalDeploy', false);
      this.handlers.onStartRun(this.selectedHero, this.selectedStage);
    });

    document.getElementById('btnOpenArmory')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalMainMenu', false);
      show('modalArmory', true);
      this.renderArmory();
    });
    document.getElementById('btnBackFromArmory')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalArmory', false);
      show('modalMainMenu', true);
      this.refreshMenu();
    });
    document.getElementById('btnArmoryRefund')?.addEventListener('click', () => {
      let refunded = 0;
      for (const upg of ARMORY_UPGRADES) {
        const rank = this.meta.armory[upg.id] || 0;
        for (let r = 0; r < rank; r++) refunded += upg.baseCost + r * upg.step;
      }
      if (refunded > 0) {
        this.meta.gold += refunded;
        this.meta.armory = {};
        saveMeta(this.meta);
        audio.playCoin();
        this.renderArmory();
      }
    });

    document.getElementById('btnOpenBestiary')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalMainMenu', false);
      show('modalBestiary', true);
      this.renderBestiary();
    });
    document.getElementById('btnBackFromBestiary')?.addEventListener('click', () => {
      audio.playUiClick();
      show('modalBestiary', false);
      show('modalMainMenu', true);
    });

    const toggleMute = () => {
      audio.ensureContext();
      audio.setMuted(!audio.muted);
      this.meta.settings.muted = audio.muted;
      saveMeta(this.meta);
      this.syncAudioUI();
    };
    document.getElementById('btnMenuMute')?.addEventListener('click', toggleMute);
    document.getElementById('btnHudMute')?.addEventListener('click', toggleMute);
    document.getElementById('btnPauseMute')?.addEventListener('click', toggleMute);

    document.getElementById('pauseVolume')?.addEventListener('input', (e) => {
      audio.ensureContext();
      const v = Number(e.target.value) / 100;
      audio.setVolume(v);
      this.meta.settings.volume = v;
      saveMeta(this.meta);
    });

    document.getElementById('btnPause')?.addEventListener('click', () => this.handlers.onTogglePause());
    document.getElementById('btnResume')?.addEventListener('click', () => this.handlers.onTogglePause());
    document.getElementById('btnQuitRun')?.addEventListener('click', () => this.handlers.onQuitRun());
    document.getElementById('btnSummaryMenu')?.addEventListener('click', () => {
      show('modalSummary', false);
      show('modalMainMenu', true);
      this.refreshMenu();
    });
    document.getElementById('btnRetryRun')?.addEventListener('click', () => {
      show('modalSummary', false);
      this.handlers.onStartRun(this.selectedHero, this.selectedStage);
    });
    this.syncAudioUI();
  }

  syncAudioUI() {
    const m = audio.muted;
    const menuBtn = document.getElementById('btnMenuMute');
    const hudBtn = document.getElementById('btnHudMute');
    const pBtn = document.getElementById('btnPauseMute');
    const slider = document.getElementById('pauseVolume');
    if (menuBtn) menuBtn.textContent = `AUDIO: ${m ? 'OFF' : 'ON'}`;
    if (hudBtn) hudBtn.textContent = m ? '🔇' : '🔊';
    if (pBtn) pBtn.textContent = m ? 'UNMUTE' : 'MUTE';
    if (slider) slider.value = Math.round(audio.volume * 100);
  }

  refreshMenu() {
    document.getElementById('menuGold').textContent = this.meta.gold;
  }

  // Merender pilihan Hero dan Arena (Stage)
  renderDeploy() {
    document.getElementById('deployGold').textContent = this.meta.gold;
    const heroGrid = document.getElementById('heroGrid');
    heroGrid.innerHTML = '';
    for (const h of Object.values(HEROES)) {
      const unlocked = this.meta.unlockedHeroes.includes(h.id);
      const selected = this.selectedHero === h.id;
      const card = document.createElement('div');
      card.className = `card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="card-title"><span>${h.icon} ${h.name}</span><span>${unlocked ? (selected ? '✓' : '') : '🔒'}</span></div>
        <div class="card-desc">${h.desc}</div>
        <div class="card-meta ${unlocked ? '' : 'gold'}">${unlocked ? `Senjata: ${WEAPONS[h.weapon].name}` : `Buka: ${h.cost} G`}</div>
      `;
      card.addEventListener('click', () => {
        if (unlocked) {
          this.selectedHero = h.id;
          audio.playUiClick();
          this.renderDeploy();
        } else if (this.meta.gold >= h.cost) {
          this.meta.gold -= h.cost;
          this.meta.unlockedHeroes.push(h.id);
          this.selectedHero = h.id;
          saveMeta(this.meta);
          audio.playChestFanfare(false);
          this.renderDeploy();
        }
      });
      heroGrid.appendChild(card);
    }

    const stageGrid = document.getElementById('stageGrid');
    stageGrid.innerHTML = '';
    for (const st of Object.values(STAGES)) {
      const hs = this.meta.highScores[st.id];
      const bestTxt = hs ? `Rekor: ${Math.floor(hs.bestTime / 60)}m${Math.floor(hs.bestTime % 60)}s | Menang: ${hs.wins}` : 'Belum ada rekor';
      const card = document.createElement('div');
      card.className = `card ${this.selectedStage === st.id ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="card-title"><span>${st.name}</span></div>
        <div class="card-desc">${st.desc}</div>
        <div class="card-meta">${st.badge} • ${bestTxt}</div>
      `;
      card.addEventListener('click', () => {
        this.selectedStage = st.id;
        audio.playUiClick();
        this.renderDeploy();
      });
      stageGrid.appendChild(card);
    }
  }

  // Merender 8 upgrade permanen di Toko Armory
  renderArmory() {
    document.getElementById('armoryGold').textContent = this.meta.gold;
    const grid = document.getElementById('armoryGrid');
    grid.innerHTML = '';
    for (const u of ARMORY_UPGRADES) {
      const rank = this.meta.armory[u.id] || 0;
      const maxed = rank >= u.max;
      const cost = u.baseCost + rank * u.step;
      const card = document.createElement('div');
      card.className = `card ${maxed ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="card-title"><span>${u.icon} ${u.name}</span><span>${rank}/${u.max}</span></div>
        <div class="card-desc">${u.desc}</div>
        <div class="card-meta gold">${maxed ? 'MAXED' : `Upgrade: ${cost} G`}</div>
      `;
      card.addEventListener('click', () => {
        if (!maxed && this.meta.gold >= cost) {
          this.meta.gold -= cost;
          this.meta.armory[u.id] = rank + 1;
          saveMeta(this.meta);
          audio.playCoin();
          this.renderArmory();
        }
      });
      grid.appendChild(card);
    }
  }

  // Merender database Bestiary musuh & jumlah kill total
  renderBestiary() {
    const grid = document.getElementById('bestiaryGrid');
    grid.innerHTML = '';
    for (const e of Object.values(ENEMIES)) {
      const kills = this.meta.bestiary[e.id] || 0;
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-title"><span style="color:${e.color}">● ${e.name}</span><span>${kills} Kills</span></div>
        <div class="card-desc">${e.lore}</div>
        <div class="card-meta">HP Dasar: ${e.hp} • Kecepatan: ${e.speed}</div>
      `;
      grid.appendChild(card);
    }
  }

  // Memperbarui HUD real-time saat bermain
  updateHud(run, player, activeBoss) {
    document.getElementById('xpBarFill').style.width = `${Math.min(100, (run.xp / run.xpToNext) * 100)}%`;
    document.getElementById('xpLevelBadge').textContent = `LV ${run.level}`;
    const m = Math.floor(run.time / 60);
    const s = Math.floor(run.time % 60);
    document.getElementById('hudTimer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    document.getElementById('hudKills').textContent = run.kills;
    document.getElementById('hudGold').textContent = run.goldEarned;
    document.getElementById('hpBarFill').style.width = `${(player.hp / player.maxHp) * 100}%`;
    document.getElementById('hpText').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const dashPct = player.dashCooldownTimer <= 0 ? 100 : Math.max(0, 100 * (1 - player.dashCooldownTimer / run.stats.dashCooldown));
    document.getElementById('dashBarFill').style.width = `${dashPct}%`;
    document.getElementById('dashText').textContent = player.dashCooldownTimer <= 0 ? 'READY' : `${player.dashCooldownTimer.toFixed(1)}s`;

    document.getElementById('hudWeapons').innerHTML = run.weapons.map((w) => {
      const def = WEAPONS[w.id];
      return `<div class="hud-slot ${w.evolved ? 'evolved' : ''}" title="${w.evolved ? def.evoName : def.name}">${def.icon}<span class="lvl">${w.evolved ? '★' : w.level}</span></div>`;
    }).join('');
    document.getElementById('hudPassives').innerHTML = run.passives.map((p) => {
      const def = PASSIVES[p.id];
      return `<div class="hud-slot" title="${def.name}">${def.icon}<span class="lvl">${p.level}</span></div>`;
    }).join('');

    const bossHud = document.getElementById('bossHud');
    if (activeBoss && !activeBoss.dead) {
      bossHud.classList.remove('hidden');
      document.getElementById('bossName').textContent = activeBoss.name.toUpperCase();
      const pct = Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100);
      document.getElementById('bossHpFill').style.width = `${pct}%`;
      document.getElementById('bossHpText').textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`;
    } else {
      bossHud.classList.add('hidden');
    }

    const banner = document.getElementById('hudBanner');
    if (run.bannerTimer > 0) {
      banner.textContent = run.bannerText;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  // Menghasilkan 3 kartu pilihan upgrade acak beserta penanda sinergi Evolusi
  buildDraftPool(run) {
    const pool = [];
    for (const w of Object.values(WEAPONS)) {
      if (run.banishedIds.has(w.id)) continue;
      const owned = getWeaponState(run, w.id);
      if (owned && owned.level < 5) {
        const evoHint = getPassiveLevel(run, w.passivePair) > 0;
        pool.push({
          kind: 'weapon', id: w.id, icon: w.icon, name: w.name,
          badge: `LV ${owned.level} → ${owned.level + 1}`,
          desc: w.levels[owned.level].note, evoHint,
        });
      } else if (!owned && run.weapons.length < MAX_ACTIVE_WEAPONS) {
        const evoHint = getPassiveLevel(run, w.passivePair) > 0;
        pool.push({ kind: 'weapon', id: w.id, icon: w.icon, name: w.name, badge: 'SENJATA BARU', desc: w.desc, evoHint });
      }
    }
    for (const p of Object.values(PASSIVES)) {
      if (run.banishedIds.has(p.id)) continue;
      const lv = getPassiveLevel(run, p.id);
      if ((lv > 0 && lv < p.maxLevel) || (lv === 0 && run.passives.length < MAX_PASSIVES)) {
        const pairedWpn = Object.values(WEAPONS).find((w) => w.passivePair === p.id && getWeaponState(run, w.id));
        pool.push({
          kind: 'passive', id: p.id, icon: p.icon, name: p.name,
          badge: lv > 0 ? `PASIF LV ${lv} → ${lv + 1}` : 'PASIF BARU',
          desc: p.desc, evoHint: !!pairedWpn,
          evoText: pairedWpn ? `Sinergi Evolusi: ${pairedWpn.name}` : '',
        });
      }
    }
    pool.sort(() => Math.random() - 0.5);
    const chosen = pool.slice(0, 3);
    while (chosen.length < 3) {
      chosen.push(chosen.length % 2 === 0
        ? { kind: 'heal', id: 'heal', icon: '💚', name: 'Nano-Repair', badge: 'PEMULIHAN', desc: 'Pulihkan +35% Max HP.', evoHint: false }
        : { kind: 'gold', id: 'gold', icon: '🪙', name: 'Credit Cache', badge: 'BONUS', desc: 'Dapatkan +25 Emas instan.', evoHint: false });
    }
    return chosen;
  }

  // Menampilkan modal Level-Up Draft 3 kartu dengan tombol Reroll & Banish
  openLevelUpDraft(run, player, onDone) {
    this.banishMode = false;
    const modal = document.getElementById('modalLevelUp');
    const title = document.getElementById('levelUpTitle');
    const container = document.getElementById('draftCards');
    const rerollBtn = document.getElementById('btnReroll');
    const banishBtn = document.getElementById('btnBanishMode');
    modal.classList.remove('hidden');
    audio.playLevelUp();

    const renderCards = () => {
      title.textContent = this.banishMode ? 'MODE BANISH — PILIH KARTU UNTUK DIHAPUS' : `LEVEL ${run.level} — PILIH MODUL`;
      document.getElementById('rerollCount').textContent = run.rerollsLeft;
      document.getElementById('banishCount').textContent = run.banishesLeft;
      rerollBtn.disabled = run.rerollsLeft <= 0;
      banishBtn.disabled = run.banishesLeft <= 0;

      const cards = this.buildDraftPool(run);
      container.innerHTML = '';
      for (const c of cards) {
        const el = document.createElement('div');
        el.className = `draft-card ${c.evoHint ? 'evo-ready' : ''} ${this.banishMode ? 'banish-target' : ''}`;
        el.innerHTML = `
          <div class="draft-badge ${c.evoHint ? 'evo' : c.kind === 'passive' ? 'passive' : ''}">${c.evoHint ? '⚡ SINERGI EVOLUSI' : c.badge}</div>
          <div class="card-title"><span>${c.icon} ${c.name}</span></div>
          <div class="card-desc">${c.desc}</div>
          ${c.evoText ? `<div class="card-meta gold">${c.evoText}</div>` : ''}
        `;
        el.addEventListener('click', () => {
          if (this.banishMode && (c.kind === 'weapon' || c.kind === 'passive')) {
            run.banishesLeft -= 1;
            run.banishedIds.add(c.id);
            this.banishMode = false;
            audio.playUiClick();
            renderCards();
            return;
          }
          applyUpgradeSelection(run, this.meta, player, c);
          audio.playUiClick();
          modal.classList.add('hidden');
          onDone();
        });
        container.appendChild(el);
      }
    };

    rerollBtn.onclick = () => {
      if (run.rerollsLeft > 0) { run.rerollsLeft -= 1; audio.playUiClick(); renderCards(); }
    };
    banishBtn.onclick = () => {
      if (run.banishesLeft > 0) { this.banishMode = !this.banishMode; audio.playUiClick(); renderCards(); }
    };
    renderCards();
  }

  // Menampilkan modal Peti Evolusi dengan animasi putar singkat
  openChestModal(run, player, onDone) {
    const modal = document.getElementById('modalChest');
    const spinner = document.getElementById('chestSpinner');
    const box = document.getElementById('chestRewardBox');
    const claim = document.getElementById('btnClaimChest');

    spinner.className = 'chest-spinner';
    box.classList.add('hidden');
    claim.classList.add('hidden');
    modal.classList.remove('hidden');

    const evoTarget = run.weapons.find((w) => canEvolveWeapon(run, w));
    let rewardHtml = '';
    if (evoTarget) {
      evoTarget.evolved = true;
      const def = WEAPONS[evoTarget.id];
      audio.playChestFanfare(true);
      rewardHtml = `<div class="draft-badge evo">EVOLUSI TIER-6 TERCAPAI</div><h3>${def.icon} ${def.evoName}</h3><p class="card-desc">${def.evoDesc}</p>`;
    } else {
      const upg = run.weapons.find((w) => w.level < 5);
      audio.playChestFanfare(false);
      if (upg) {
        upg.level += 1;
        const def = WEAPONS[upg.id];
        rewardHtml = `<div class="draft-badge">UPGRADE DARI CACHE</div><h3>${def.icon} ${def.name} LV ${upg.level}</h3><p class="card-desc">${def.levels[upg.level - 1].note}</p>`;
      } else {
        const gold = Math.round(50 * run.stats.goldMult);
        run.goldEarned += gold;
        player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.25));
        rewardHtml = `<div class="draft-badge">SUPLAI EKSTRA</div><h3>🪙 +${gold} Emas & +25% HP</h3><p class="card-desc">Semua senjata sudah maksimal.</p>`;
      }
    }

    setTimeout(() => {
      spinner.classList.add('done');
      box.innerHTML = rewardHtml;
      box.classList.remove('hidden');
      claim.classList.remove('hidden');
    }, 850);

    claim.onclick = () => {
      audio.playUiClick();
      modal.classList.add('hidden');
      onDone();
    };
  }

  // Menampilkan statistik live di Menu Pause
  renderPauseModal(run) {
    const loadout = document.getElementById('pauseLoadout');
    const items = [
      ...run.weapons.map((w) => {
        const d = WEAPONS[w.id];
        return `<div class="loadout-item"><span>${d.icon} ${w.evolved ? d.evoName : d.name}</span><strong>${w.evolved ? 'TIER-6 ★' : `LV ${w.level}`}</strong></div>`;
      }),
      ...run.passives.map((p) => {
        const d = PASSIVES[p.id];
        return `<div class="loadout-item"><span>${d.icon} ${d.name}</span><strong>LV ${p.level}</strong></div>`;
      }),
    ];
    loadout.innerHTML = items.join('');

    const s = run.stats;
    const rows = [
      ['Max HP', s.maxHp], ['Armor', s.armor], ['Move Speed', s.moveSpeed],
      ['Damage (Might)', `${Math.round(s.might * 100)}%`],
      ['Cooldown', `${Math.round(s.cooldownMult * 100)}%`],
      ['Area Size', `${Math.round(s.areaMult * 100)}%`],
      ['Crit Chance', `${Math.round(s.critChance * 100)}%`],
      ['Crit Mult', `${s.critMult.toFixed(2)}x`],
      ['Pickup Radius', `${s.pickupRadius}px`],
      ['Dash Cooldown', `${s.dashCooldown.toFixed(1)}s`],
    ];
    document.getElementById('pauseStatsTable').innerHTML = rows
      .map(([k, v]) => `<div class="stat-cell"><span>${k}</span><strong>${v}</strong></div>`).join('');
  }

  // Menampilkan ringkasan akhir ronde beserta rincian damage tiap senjata
  openSummaryModal(run) {
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('modalSummary').classList.remove('hidden');
    document.getElementById('summaryTitle').textContent = run.victory ? 'SECTOR SECURED — VICTORY!' : 'SIGNAL LOST — GAME OVER';
    document.getElementById('summarySubtitle').textContent = `${HEROES[run.heroId].name} • ${STAGES[run.stageId].name}`;

    const m = Math.floor(run.time / 60);
    const s = Math.floor(run.time % 60);
    document.getElementById('summaryStats').innerHTML = [
      ['SURVIVED', `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`],
      ['LEVEL', run.level],
      ['KILLS', run.kills],
      ['GOLD EARNED', `+${run.goldEarned} G`],
    ].map(([l, v]) => `<div class="summary-box"><div class="muted">${l}</div><div class="val">${v}</div></div>`).join('');

    const sorted = [...run.weapons].sort((a, b) => b.totalDamage - a.totalDamage);
    const maxDmg = Math.max(1, sorted[0]?.totalDamage || 1);
    document.getElementById('summaryDamageList').innerHTML = sorted.map((w) => {
      const def = WEAPONS[w.id];
      const pct = Math.round((w.totalDamage / maxDmg) * 100);
      return `<div class="dmg-row"><div class="dmg-row-head"><span>${def.icon} ${w.evolved ? def.evoName : def.name}</span><strong>${w.totalDamage.toLocaleString()} DMG</strong></div><div class="dmg-bar-bg"><div class="dmg-bar-fill" style="width:${pct}%"></div></div></div>`;
    }).join('');
  }
}
