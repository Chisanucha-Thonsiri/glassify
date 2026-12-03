import { useEffect } from 'react';
import glasswares from '../data/glasswares';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {faXmark,faFlask, faRulerVertical,faTriangleExclamation,faDroplet} from '@fortawesome/free-solid-svg-icons';
import '../App.css'

function colorText(str, words) {
    if (!str || !words || words.length === 0) return str;

    const sortedWords = [...words].sort((a, b) => b.word.length - a.word.length);
    const regexStr = sortedWords
        .map((w) => w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|');
    const chunks = str.split(new RegExp(`(${regexStr})`, 'g'));

    return chunks.map((chunk, i) => {
        if (!chunk) return null;
        const found = sortedWords.find((w) => w.word === chunk);
        if (!found) return chunk;
        return (
            <span key={i} className={found.color === 'yellow' ? 'hl-yellow' : 'hl-cyan'}>
                {chunk}
            </span>
        );
    });
}

function InfoOverlay({ showOverlay, setOverlay }) {
    const item = glasswares[showOverlay];

    useEffect(() => {
        if (!item) return;
        const closeEsc = (e) => {
            if (e.key === 'Escape') setOverlay(null);
        };
        window.addEventListener('keydown', closeEsc);
        return () => window.removeEventListener('keydown', closeEsc);
    }, [item, setOverlay]);

    if (!item) return null;

    const backupPic = `https://placehold.co/320x320/1E2233/00D2FF?text=${encodeURIComponent(item.nameEN)}`;

    return (
        <div className="info-dim" onClick={() => setOverlay(null)}>
            <div className="info-drawer" onClick={(e) => e.stopPropagation()}>
                <div className="info-head">
                    <div className="info-name-wrap">
                        <h2 className="info-th">{item.nameTH}</h2>
                        <span className="info-en">{item.nameEN}</span>
                    </div>
                    <button
                        type="button"
                        className="btn-close-info"
                        onClick={() => setOverlay(null)}
                        aria-label="ปิดหน้าต่าง"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>

                <div className="info-body">
                    <div className="info-top-box">
                        <img
                            src={item.pic}
                            alt={item.nameEN}
                            className="info-pic"
                            onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = backupPic;
                            }}
                        />
                        <div className="info-badge-col">
                            <span className="group-tag">
                                <FontAwesomeIcon icon={item.group === 'เครื่องแก้ววัดปริมาตร' ? faRulerVertical : faFlask} />
                                {item.group}
                            </span>
                            <p className="role-sub">{item.type}</p>
                        </div>
                    </div>

                    <div className="info-part">
                        <h3 className="part-head">ลักษณะและการใช้งาน</h3>
                        <p className="part-p">
                            {colorText(item.desc, item.keyWords)}
                        </p>
                    </div>

                    <div className="info-part">
                        <h3 className="part-head">ขั้นตอนการใช้งาน</h3>
                        <ol className="step-ul">
                            {item.usageStep.map((step, i) => (
                                <li key={i} className="step-li">
                                    <span className="step-no">{i + 1}.</span>
                                    <span>{colorText(step, item.keyWords)}</span>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <div className="warn-box">
                        <div className="warn-title">
                            <FontAwesomeIcon icon={faTriangleExclamation} />
                            <span>ข้อควรระวัง</span>
                        </div>
                        <p className="part-p">
                            {colorText(item.caution, item.keyWords)}
                        </p>
                    </div>

                    <div className="info-part info-part-end">
                        <h3 className="part-head">
                            <FontAwesomeIcon icon={faDroplet} className="part-icon" />
                            การทำความสะอาด
                        </h3>
                        <p className="part-p">
                            {colorText(item.cleaning, item.keyWords)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default InfoOverlay;