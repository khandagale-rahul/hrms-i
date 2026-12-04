require "rails_helper"

RSpec.describe "Reference data API", type: :request do
  describe "GET /api/v1/reference_data" do
    it "requires a login" do
      get "/api/v1/reference_data"

      expect(response).to have_http_status(:unauthorized)
    end

    context "when logged in" do
      let!(:united_kingdom) { create(:country, code: "GB", name: "United Kingdom", currency: create(:currency, code: "GBP")) }
      let!(:brazil) { create(:country, code: "BR", name: "Brazil") }
      let!(:sales) { create(:department, name: "Sales") }
      let!(:engineering) { create(:department, name: "Engineering") }
      let!(:engineer) { create(:job_title, name: "Software Engineer") }

      before do
        log_in
        get "/api/v1/reference_data"
      end

      it "returns countries by name, with their code and currency" do
        expect(response.parsed_body["countries"]).to eq([
          { "id" => brazil.id, "code" => "BR", "name" => "Brazil", "currency" => brazil.currency.code },
          { "id" => united_kingdom.id, "code" => "GB", "name" => "United Kingdom", "currency" => "GBP" }
        ])
      end

      it "returns departments by name" do
        expect(response.parsed_body["departments"]).to eq([ { "id" => engineering.id, "name" => "Engineering" }, { "id" => sales.id, "name" => "Sales" } ])
      end

      it "returns job titles by name" do
        expect(response.parsed_body["job_titles"]).to eq([ { "id" => engineer.id, "name" => "Software Engineer" } ])
      end
    end
  end
end
