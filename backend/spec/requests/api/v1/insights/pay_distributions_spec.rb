require "rails_helper"

RSpec.describe "Pay distribution API: GET /api/v1/insights/pay_distribution", type: :request do
  def path = "/api/v1/insights/pay_distribution"

  let(:currency) { create(:currency, code: "INR", usd_rate: "0.0118", rate_date: Date.new(2026, 12, 1)) }
  let(:india) { create(:country, name: "India", currency:) }
  let(:engineer) { create(:job_title, name: "Engineer") }

  it "requires a login" do
    get path, params: { country_id: india.id }

    expect(response).to have_http_status(:unauthorized)
  end

  context "with employees in the group" do
    let(:params) { { country_id: india.id, job_title_id: engineer.id } }

    def expected_group
      { "country" => { "id" => india.id, "name" => "India", "currency" => "INR" },
        "job_title" => { "id" => engineer.id, "name" => "Engineer" },
        "headcount" => 2, "small_group" => true, "usd_rate" => "0.0118", "rate_date" => "2026-12-01" }
    end
    def expected_figures
      { "local" => { "min" => "1000000.00", "p25" => "1250000.13", "median" => "1500000.25",
                     "average" => "1500000.25", "p75" => "1750000.38", "max" => "2000000.50" },
        "usd" => { "min" => "11800.00", "p25" => "14750.00", "median" => "17700.00",
                   "average" => "17700.00", "p75" => "20650.00", "max" => "23600.01" } }
    end

    before do
      log_in
      create(:employee, country: india, job_title: engineer, current_salary: "1000000")
      create(:employee, country: india, job_title: engineer, current_salary: "2000000.50")
    end

    it "returns the group, its headcount and the rate", :aggregate_failures do
      get(path, params:)

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body.except("local", "usd")).to eq(expected_group)
    end

    it "returns the figures in local currency and USD, as two-decimal strings" do
      get(path, params:)

      expect(response.parsed_body.slice("local", "usd")).to eq(expected_figures)
    end

    it "runs the same number of queries for any headcount" do
      few = count_queries { get(path, params:) }
      create_list(:employee, 20, country: india, job_title: engineer)
      many = count_queries { get(path, params:) }

      expect(many).to eq(few)
    end
  end

  context "when logged in" do
    before { log_in }

    it "returns null figures and no job title when nobody matches", :aggregate_failures do
      get path, params: { country_id: india.id }

      expect(response.parsed_body).to include("job_title" => nil, "headcount" => 0, "small_group" => false)
      expect(response.parsed_body.values_at("local", "usd").flat_map(&:values)).to all(be_nil)
    end

    it "needs a country" do
      get path

      expect(response).to have_http_status(:bad_request)
    end

    it "rejects a list of ids", :aggregate_failures do
      get path, params: { country_id: [ india.id ] }
      expect(response).to have_http_status(:bad_request)

      get path, params: { country_id: india.id, job_title_id: [ engineer.id ] }
      expect(response).to have_http_status(:bad_request)
    end

    it "treats a blank job title as every job title", :aggregate_failures do
      get path, params: { country_id: india.id, job_title_id: "" }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["job_title"]).to be_nil
    end

    it "shows a whole-number rate without decimals" do
      get path, params: { country_id: create(:country, currency: create(:currency, usd_rate: "1")).id }

      expect(response.parsed_body["usd_rate"]).to eq("1")
    end

    it "returns 404 for an unknown country or job title", :aggregate_failures do
      get path, params: { country_id: 0 }
      expect(response).to have_http_status(:not_found)

      get path, params: { country_id: india.id, job_title_id: 0 }
      expect(response).to have_http_status(:not_found)
    end
  end
end
