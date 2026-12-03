from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.lib.utils import ImageReader
from pathlib import Path

root = Path(__file__).resolve().parents[2]
out = root / 'output/pdf/Paytm_Saathi_Track1_Presentation.pdf'
c = canvas.Canvas(str(out), pagesize=(960, 540))
navy, blue, ink, muted = map(HexColor, ['#10234B', '#0089B7', '#162846', '#526881'])

def text(x, y, value, size=20, color=ink, bold=False, width=820):
    font = 'Helvetica-Bold' if bold else 'Helvetica'
    c.setFont(font, size); c.setFillColor(color)
    words = value.split(); line = ''
    for word in words:
        trial = (line + ' ' + word).strip()
        if stringWidth(trial, font, size) > width and line:
            c.drawString(x, y, line); y -= size * 1.35; line = word
        else: line = trial
    if line: c.drawString(x, y, line)
    return y - size * 1.4

def base(section, title, num):
    c.setFillColor(HexColor('#F5F8FC')); c.rect(0, 0, 960, 540, fill=1, stroke=0)
    c.setFillColor(blue); c.rect(0, 526, 960, 14, fill=1, stroke=0)
    text(55, 482, section.upper(), 12, blue, True)
    text(55, 433, title, 32, navy, True)
    text(55, 25, 'PAYTM SAATHI  /  TRACK 1 MERCHANT GROWTH AI', 10, muted)
    text(895, 25, str(num).zfill(2), 10, muted)

def item(y, heading, body):
    text(62, y, heading, 20, blue, True)
    return text(62, y-30, body, 17, ink, width=815)-20

c.setFillColor(navy); c.rect(0,0,960,540,fill=1,stroke=0)
c.setFillColor(blue); c.rect(0,0,16,540,fill=1,stroke=0)
text(65, 461, 'TRACK 1  /  MERCHANT GROWTH AI', 14, HexColor('#9BE3F4'), True)
text(65, 340, 'Paytm Saathi', 48, white, True)
text(65, 290, 'A growth copilot for small merchants', 24, white)
text(65, 110, 'Hackathon prototype  |  Synthetic data and simulated campaigns', 15, HexColor('#C3D9E8'))
c.showPage()

base('The challenge','Payment data alone does not give merchants a plan',2)
y=367
y=item(y,'Insights are hard to act on','Merchants see collections but need to identify quiet hours, changes in sales and a useful next step.')
y=item(y,'Every shop has a different customer pattern','A kirana may rely on regulars, while a station stall serves mostly walk-ins.')
y=item(y,'The data is incomplete','Cash and other channels can hide continued visits. Payment activity alone cannot establish customer loss.')
c.showPage()

base('Proposed solution','A merchant copilot from insight to action',3)
y=372
y=item(y,'Detect and diagnose','Growth Radar calculates trends and shows evidence, assumptions and data coverage.')
y=item(y,'Decide and do','Suggest a public in-store action or review an opted-in audience and a draft message.')
y=item(y,'Prove','Compare matching historical periods and optionally add register totals for cash and other channels.')
text(62,91,'Merchant approval stays in the campaign simulation flow.',16,muted)
c.showPage()

base('Technology','Built around transparent analytics',4)
y=369
y=item(y,'Merchant experience','Next.js, React and TypeScript power the responsive dashboard. Recharts displays business trends.')
y=item(y,'Evidence and AI','TypeScript computes metrics. Gemini or Groq answers questions using approved analytics tools.')
y=item(y,'Safety and accessibility','Zod validates requests. Browser speech supports voice input and optional read-aloud.')
text(62,92,'Prototype uses bundled synthetic JSON data. Live merchant integrations are future work.',15,muted)
c.showPage()

base('Unique selling proposition','Recommendations adapt to the merchant',5)
y=369
y=item(y,'Regulars, walk-ins and mixed shops','The strategy changes with customer patterns and can suggest actions without identifying customers.')
y=item(y,'Evidence before action','Digital inactivity is shown as a payment pattern. The merchant can inspect the evidence and review a draft.')
y=item(y,'Consent and profitability','Direct outreach uses recorded opt-in. A discount calculator estimates the additional units needed to match gross profit.')
c.showPage()

base('Impact and benefits','Help merchants make informed growth decisions',6)
y=369
y=item(y,'For merchants','Find quieter hours and review a relevant action in one place. Voice offers another way to ask questions.')
y=item(y,'For customer trust','Public offers work without a customer list. Personalized outreach requires consent and merchant review.')
y=item(y,'For learning','Matched-period comparisons provide a starting point. A real pilot would track outcomes and measure incremental margin.')
text(62,92,'Impact is a hypothesis to validate. Campaign counters and projections in the demo are simulated.',15,muted)
c.showPage()

base('Business model','Proposed freemium model for a pilot',7)
y=369
y=item(y,'Free','Daily sales summary and a small set of growth insights encourage merchants to try Saathi.')
y=item(y,'Paid merchant plan','A subscription could offer higher Copilot usage and advanced campaign planning, potentially bundled with merchant services.')
y=item(y,'Validate before pricing','Pilot with merchants to measure adoption, willingness to pay, operating costs and incremental profit.')
text(62,92,'Pricing and commercial partnerships are proposals, not current product revenue.',15,muted)
c.showPage()
c.save()
print(out)
