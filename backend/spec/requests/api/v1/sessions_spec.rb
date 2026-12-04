require "rails_helper"

RSpec.describe "Session API", type: :request do
  let!(:user) { create(:user, email_address: "hr@example.com", password: "s3cret-pass") }

  def log_in(email_address: "hr@example.com", password: "s3cret-pass")
    post "/api/v1/session", params: { email_address:, password: }, as: :json
  end

  describe "POST /api/v1/session" do
    it "logs in with valid credentials", :aggregate_failures do
      log_in

      expect(response).to have_http_status(:created)
      expect(response.parsed_body).to eq("email_address" => "hr@example.com")
      expect(response.headers["Set-Cookie"]).to match(/session_id=.*httponly/i)
    end

    it "accepts the email in any case and with spaces" do
      log_in(email_address: "  HR@Example.com ")

      expect(response).to have_http_status(:created)
    end

    it "rejects a wrong password", :aggregate_failures do
      log_in(password: "wrong")

      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq("error" => "Invalid email or password")
    end

    it "rejects an unknown email with the same message", :aggregate_failures do
      log_in(email_address: "nobody@example.com")

      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq("error" => "Invalid email or password")
    end
  end

  describe "GET /api/v1/session" do
    it "returns the current user when logged in", :aggregate_failures do
      log_in
      get "/api/v1/session", as: :json

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq("email_address" => "hr@example.com")
    end

    it "returns 401 when not logged in", :aggregate_failures do
      get "/api/v1/session", as: :json

      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq("error" => "Not logged in")
    end
  end

  describe "DELETE /api/v1/session" do
    it "logs out", :aggregate_failures do
      log_in
      delete "/api/v1/session", as: :json

      expect(response).to have_http_status(:no_content)
      expect(user.sessions).to be_empty
    end

    it "ends the session for later requests" do
      log_in
      delete "/api/v1/session", as: :json
      get "/api/v1/session", as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    it "returns 401 when not logged in" do
      delete "/api/v1/session", as: :json

      expect(response).to have_http_status(:unauthorized)
    end
  end
end
