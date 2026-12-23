from auth.auth_database import AuthBase, auth_engine
from auth import auth_models


def initialize_auth_database():
    AuthBase.metadata.create_all(bind=auth_engine)
    print("Authentication database initialized successfully.")


if __name__ == "__main__":
    initialize_auth_database()