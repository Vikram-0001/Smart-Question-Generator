"""
Database migration helper — run this to initialize or reset the database.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.database.connection import init_db, engine
from backend.database import schemas

if __name__ == "__main__":
    print("Initializing SmartQGen database...")
    init_db()
    print("✓ Database tables created successfully.")
    print(f"  Database: {engine.url}")
