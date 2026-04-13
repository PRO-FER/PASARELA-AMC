-- Create user timestamp function
CREATE OR REPLACE FUNCTION fn_update_user_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.user_updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create user timestamp trigger
CREATE TRIGGER trg_user_updated_at
    BEFORE UPDATE ON t_user
    FOR EACH ROW
    EXECUTE FUNCTION fn_update_user_timestamp();

-- Update admin password with bcrypt hash
UPDATE t_user SET user_password = '$2a$10$Goae1mFulsL7vk2gKJaM2.14JGO5KMrg1ndMD2p5sFIur2CL/4K.O' WHERE user_email = 'admin@amc.gob.ec';
