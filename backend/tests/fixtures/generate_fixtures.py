"""Generates SYNTHETIC test documents (all names/numbers are fake).
Run: python3 generate_fixtures.py   (needs Pillow + reportlab; only for regenerating fixtures)"""
import random, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

OUT = os.path.dirname(os.path.abspath(__file__))
FD = "/usr/share/fonts/truetype/liberation/"
F = lambda n, b=False: ImageFont.truetype(FD + ("LiberationSans-Bold.ttf" if b else "LiberationSans-Regular.ttf"), n)

def page(lines, name, ext="png", rotate=0, blur=0, noise=0, scale=1.0, quality=90):
    W, H = 1240, 1754
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([40, 40, W - 40, H - 40], outline="black", width=4)
    y = 90
    for text, size, bold, center in lines:
        f = F(size, bold)
        if text == "---":
            d.line([80, y, W - 80, y], fill="black", width=2); y += 20; continue
        x = (W - d.textlength(text, font=f)) / 2 if center else 90
        d.text((x, y), text, font=f, fill="black")
        y += int(size * 1.7)
    if rotate: img = img.rotate(rotate, expand=False, fillcolor="white")
    if blur: img = img.filter(ImageFilter.GaussianBlur(blur))
    if noise:
        px = img.load()
        for _ in range(int(W * H * noise)):
            px[random.randrange(W), random.randrange(H)] = (random.randint(0,255),) * 3
    if scale != 1.0:
        img = img.resize((int(W * scale), int(H * scale)))
    img.save(os.path.join(OUT, f"{name}.{ext}"), quality=quality)

random.seed(7)
C = lambda t, s=34, b=True: (t, s, b, True)
L = lambda t, s=30, b=False: (t, s, b, False)

page([C("CENTRAL BOARD OF SECONDARY EDUCATION", 40), C("SENIOR SCHOOL CERTIFICATE EXAMINATION 2024", 32), C("STATEMENT OF MARKS (SYNTHETIC TEST DOCUMENT)", 28, False), L("---"),
      L("Name of Candidate : AARAV TEST SHARMA"), L("Father's Name : SURESH TEST SHARMA"), L("Roll No : 9900123    Gender : Male"),
      L("School : GOVT. SENIOR SECONDARY SCHOOL, SOLAN, HIMACHAL PRADESH"), L("Stream : Science"), L("---"),
      L("Subject                    Marks Obtained      Maximum"),
      L("English                         82                100"), L("Physics                         85                100"),
      L("Chemistry                       88                100"), L("Mathematics                    90                100"), L("Computer Science                80                100"), L("---"),
      L("Total Marks Obtained 425   Maximum Marks 500", 30, True), L("Result : PASS"), L("Year of Passing : 2024")], "marksheet_cbse12")

page([C("BAHRA TEST UNIVERSITY", 42), C("Bachelor of Technology (Computer Science and Engineering)", 30), C("SEMESTER 6 GRADE CARD (SYNTHETIC)", 28, False), L("---"),
      L("Student's Name : MEERA TEST VERMA"), L("Enrolment No : BU23TEST001"), L("Gender : F"), L("Session : 2025"), L("State : Himachal Pradesh"), L("---"),
      L("SGPA : 8.4                 CGPA : 8.2"), L("Result : PASS")], "marksheet_university", ext="jpg", rotate=1.2, blur=0.8, noise=0.004)

page([C("GOVERNMENT OF HIMACHAL PRADESH", 38), C("OFFICE OF THE TEHSILDAR, SOLAN", 30), C("INCOME CERTIFICATE (SYNTHETIC TEST DOCUMENT)", 32), L("---"),
      L("This is to certify that Shri ROHAN TEST KUMAR S/O LATE RAM TEST LAL"), L("is a resident of Solan, Himachal Pradesh."),
      L("The annual family income from all sources is Rs. 2,40,000/-"), L("(Rupees Two Lakh Forty Thousand only) for the year 2025."), L("Date: 12/03/2025")], "income_certificate")

page([C("GOVERNMENT OF HIMACHAL PRADESH", 38), C("DOMICILE CERTIFICATE (SYNTHETIC TEST DOCUMENT)", 32), L("---"),
      L("This is to certify that Km. PRIYA TEST DEVI D/O SHRI MOHAN TEST LAL"), L("is a permanent resident of village Test Nagar, district Solan,"),
      L("State of Himachal Pradesh, and has been residing here since birth."), L("Gender : Female"), L("Issued by the Sub-Divisional Magistrate, Himachal Pradesh")], "domicile_certificate")

page([C("GOVERNMENT OF HIMACHAL PRADESH", 38), C("CASTE CERTIFICATE (SYNTHETIC TEST DOCUMENT)", 32), L("---"),
      L("Certified that Km. KAVYA TEST DEVI belongs to the"), L("Scheduled Caste community as per the Constitution"), L("(Scheduled Castes) Order. Himachal Pradesh.")], "caste_certificate")

# low quality: heavy blur + tiny + noise
page([C("SENIOR SCHOOL CERTIFICATE EXAMINATION", 36), L("Name of Candidate : LOW QUALITY TEST"), L("Total Marks Obtained 300   Maximum Marks 500")], "marksheet_lowquality", ext="jpg", blur=3.2, noise=0.03, scale=0.35, quality=30)

# unrelated image: blank page with one line
page([C("Happy Birthday!", 60)], "unrelated_page")

# text-based PDF
c = canvas.Canvas(os.path.join(OUT, "marksheet_text.pdf"), pagesize=A4)
y = 800
for t in ["SECONDARY SCHOOL EXAMINATION CLASS X (SYNTHETIC)", "HIMACHAL PRADESH BOARD OF SCHOOL EDUCATION", "Name of Candidate : NEHA TEST THAKUR", "Sex : Female",
          "School : GOVT. HIGH SCHOOL TEST, SHIMLA", "Total Marks Obtained 456 out of 500", "Percentage : 91.2", "Year of Passing : 2023"]:
    c.setFont("Helvetica", 13); c.drawString(60, y, t); y -= 28
c.save()

# scanned PDF (image only, no text layer)
img = Image.open(os.path.join(OUT, "income_certificate.png")).convert("RGB")
img.save(os.path.join(OUT, "scanned_income.pdf"), "PDF", resolution=150)

# fake image: plain text pretending to be a PNG
open(os.path.join(OUT, "fake_image.png"), "w").write("this is not really an image, just text pretending to be one")
print("fixtures written to", OUT)
