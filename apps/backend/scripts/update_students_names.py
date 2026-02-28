import asyncio
import random
import uuid
from sqlalchemy import select, update
from sqlalchemy.orm import sessionmaker

from app.db.session import engine
from app.domains.personalization.models.personalization import (
    StudentProfile,
    DiagnosticResult,
    TutoringProgram,
)
from app.domains.compiler.models.compiler import CompilerJob

# Nigerian Names Dataset
NIGERIAN_NAMES = {
    "Yoruba": [
        ("Ade", "Adeyemi"), ("Bolu", "Balogun"), ("Tosin", "Adeleke"), ("Femi", "Otedola"),
        ("Tayo", "Ayeni"), ("Seyi", "Makinde"), ("Funke", "Akindele"), ("Kemi", "Adeosun"),
        ("Yemi", "Osinbajo"), ("Bola", "Tinubu"), ("Remi", "Tinubu"), ("Babajide", "Sanwo-Olu"),
        ("Folake", "Coker"), ("Kunle", "Afolayan"), ("Tiwa", "Savage"), ("Wizkid", "Balogun"),
        ("Davido", "Adeleke"), ("Burna", "Ogulu"), ("Simi", "Ogunleye"), ("Falz", "Falana")
    ],
    "Igbo": [
        ("Chinedu", "Ikedieze"), ("Nkechi", "Blessing"), ("Emeka", "Ihedioha"), ("Chioma", "Chukwuka"),
        ("Obi", "Ezekwesili"), ("Ngozi", "Okonjo-Iweala"), ("Peter", "Obi"), ("Chukwuma", "Soludo"),
        ("Oby", "Ezekwesili"), ("Chimamanda", "Adichie"), ("Chinua", "Achebe"), ("Flavour", "Nabania"),
        ("Phyno", "Azubuike"), ("P-Square", "Okoye"), ("Don", "Jazzy"), ("Genevieve", "Nnaji"),
        ("Rita", "Dominic"), ("Pete", "Edochie"), ("Osita", "Iheme"), ("Kanayo", "Kanayo")
    ],
    "Hausa": [
        ("Aminu", "Tambuwal"), ("Nasir", "El-Rufai"), ("Atiku", "Abubakar"), ("Muhammadu", "Buhari"),
        ("Aisha", "Buhari"), ("Sanusi", "Lamido"), ("Umar", "Ganduje"), ("Rabiu", "Kwankwaso"),
        ("Shehu", "Sani"), ("Fatima", "Dangote"), ("Aliko", "Dangote"), ("Abdulsamad", "Rabiu"),
        ("Hadiza", "Bala-Usman"), ("Zainab", "Ahmed"), ("Sadiya", "Farouq"), ("Ali", "Nuhu"),
        ("Rahama", "Sadau"), ("Nuhu", "Ribadu"), ("Mansur", "Dan-Ali"), ("Boss", "Mustapha")
    ]
}

async def update_students():
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    
    async with async_session() as session:
        # Fetch all students
        result = await session.execute(select(StudentProfile))
        students = result.scalars().all()
        
        updated_count = 0
        used_codes = set()
        
        print(f"Found {len(students)} students to update.")

        # Flatten name list for random selection
        all_names = []
        for tribe in NIGERIAN_NAMES.values():
            all_names.extend(tribe)
        
        random.shuffle(all_names)

        for i, student in enumerate(students):
            # Pick a name
            first, last = all_names[i % len(all_names)]
            
            # Generate friendly ID (code)
            base_code = f"{first.lower()}-{last.lower()}"
            code = base_code
            counter = 1
            while code in used_codes:
                code = f"{base_code}-{counter}"
                counter += 1
            
            used_codes.add(code)
            
            old_id = student.student_id
            new_id = code
            new_name = f"{first} {last}"
            
            print(f"Updating {student.full_name} ({old_id}) -> {new_name} ({new_id})")
            
            # Update Student Profile
            student.full_name = new_name
            student.student_id = new_id
            
            # Cascade Update (Manually, since no foreign keys in code)
            # 1. DiagnosticResult
            await session.execute(
                update(DiagnosticResult)
                .where(DiagnosticResult.student_id == old_id)
                .values(student_id=new_id)
            )
            
            # 2. TutoringProgram
            await session.execute(
                update(TutoringProgram)
                .where(TutoringProgram.student_id == old_id)
                .values(student_id=new_id)
            )
            
            # 3. CompilerJob
            await session.execute(
                update(CompilerJob)
                .where(CompilerJob.student_id == old_id)
                .values(student_id=new_id)
            )
            
            updated_count += 1

        await session.commit()
        print(f"Successfully updated {updated_count} students.")

if __name__ == "__main__":
    from sqlalchemy.ext.asyncio import AsyncSession
    try:
        asyncio.run(update_students())
    except Exception as e:
        print(f"Error: {e}")
