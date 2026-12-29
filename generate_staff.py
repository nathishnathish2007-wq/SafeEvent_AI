import random

first_names = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Riya", "Diya", "Saanvi", "Ananya", "Ishita", "Anushka", "Rohan", "Kabir", "Aryan", "Dhruv", "Ishaan", "Neha", "Priya", "Pooja", "Rahul", "Vikram", "Suresh", "Karthik", "Deepa", "Kavya", "Meera", "Manoj", "Ajay", "Raj", "Sanjay", "Kiran", "Nikhil", "Gaurav", "Amit", "Sneha", "Swati", "Nisha", "Priyanka", "Shruti"]
last_names = ["Kumar", "Sharma", "Singh", "Patel", "Reddy", "Rao", "Nair", "Menon", "Das", "Bose", "Gupta", "Joshi", "Iyer", "Pillai", "Gowda", "Hedge", "Shenoy", "Balakrishnan", "Varghese", "Chacko", "Yadav", "Verma", "Chauhan", "Bhat"]
departments = ["Security", "Medical", "Operations", "Logistics", "Communication"]
roles = {
    "Security": ["Security Guard", "Security Lead", "Gate Marshal", "Crowd Monitor"],
    "Medical": ["First Responder", "Medical Officer", "Nurse", "Paramedic"],
    "Operations": ["Ops Coordinator", "Field Exec", "Zone Supervisor"],
    "Logistics": ["Supply Coordinator", "Tech Support", "Inventory Mgr"],
    "Communication": ["Comms Officer", "PA Announcer", "Info Desk"]
}

sql_lines = []
sql_lines.append("USE safeevent_db;")
sql_lines.append("")
sql_lines.append("INSERT IGNORE INTO staff (staff_id, name, email, phone, department, role, status, created_at, updated_at) VALUES")

values = []
for i in range(7, 601):
    staff_id = f"STF-{i:03d}"
    fname = random.choice(first_names)
    lname = random.choice(last_names)
    name = f"{fname} {lname}"
    email = f"{fname.lower()}.{lname.lower()}{i}@safeevent.in"
    phone = f"+91 9{random.randint(100000000, 999999999)}"
    dept = random.choice(departments)
    role = random.choice(roles[dept])
    
    val = f"('{staff_id}', '{name}', '{email}', '{phone}', '{dept}', '{role}', 'On Duty', NOW(), NOW())"
    values.append(val)

sql_lines.append(",\n".join(values) + ";")

with open("1-DATABASE-SQL/migration_v5_staff_expansion.sql", "w") as f:
    f.write("\n".join(sql_lines))
    f.write("\n")

print("Generated migration script.")
