
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# 데이터베이스 접속 주소
# (예: CREATE DATABASE crazy_arcade CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;)
DATABASEURL = 'mysql+pymysql://mygame:mysql80!@localhost:3306/crazyarcade'

engine = create_engine(DATABASEURL, echo=True)

SessionFactory = sessionmaker(autocommit=False, bind=engine, autoflush=False)

def get_db():
    session = SessionFactory()
    try:
        yield session
    finally:
        session.close()
