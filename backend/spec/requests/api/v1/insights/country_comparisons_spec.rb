require "rails_helper"

RSpec.describe "Country comparison API: GET /api/v1/insights/country_comparison", type: :request do
  def path = "/api/v1/insights/country_comparison"

  let(:india) { create(:country, name: "India", currency: create(:currency, code: "INR", usd_rate: "0.0118")) }
  let(:engineer) { create(:job_title, name: "Engineer") }

  it "requires a login" do
    get path

    expect(response).to have_http_status(:unauthorized)
  end

  context "when logged in" do
    before { log_in }

    def expected_india
      { "country" => { "id" => india.id, "name" => "India", "currency" => "INR" },
        "headcount" => 2, "small_group" => true, "usd_rate" => "0.0118", "rate_date" => "2026-12-01",
        "usd" => { "min" => "11800.00", "p25" => "14750.00", "median" => "17700.00",
                   "average" => "17700.00", "p75" => "20650.00", "max" => "23600.01" } }
    end

    it "returns each country's figures in USD with its rate", :aggregate_failures do
      create(:employee, country: india, job_title: engineer, current_salary: "1000000")
      create(:employee, country: india, job_title: engineer, current_salary: "2000000.50")

      get path, params: { job_title_id: engineer.id }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq("job_title" => { "id" => engineer.id, "name" => "Engineer" }, "countries" => [ expected_india ])
    end

    it "runs the same number of queries for any number of countries" do
      create(:employee, country: india)
      few = count_queries { get path }
      create_list(:employee, 3)
      many = count_queries { get path }

      expect(many).to eq(few)
    end

    it "treats a blank job title as every job title" do
      get path, params: { job_title_id: "" }

      expect(response.parsed_body).to eq("job_title" => nil, "countries" => [])
    end

    it "rejects a list of ids" do
      get path, params: { job_title_id: [ engineer.id ] }

      expect(response).to have_http_status(:bad_request)
    end

    it "returns 404 for an unknown job title" do
      get path, params: { job_title_id: 0 }

      expect(response).to have_http_status(:not_found)
    end
  end
end
