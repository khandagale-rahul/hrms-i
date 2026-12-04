require "rails_helper"

RSpec.describe "Cost breakdown API: GET /api/v1/insights/cost_breakdown", type: :request do
  def path = "/api/v1/insights/cost_breakdown"

  let(:india) { create(:country, name: "India", currency: create(:currency, code: "INR", usd_rate: "0.0118")) }
  let(:engineering) { create(:department, name: "Engineering") }

  it "requires a login" do
    get path

    expect(response).to have_http_status(:unauthorized)
  end

  context "when logged in" do
    before { log_in }

    def expected_breakdown
      { "headcount" => 2, "usd_total" => "35400.01",
        "by_country" => [ { "country" => { "id" => india.id, "name" => "India", "currency" => "INR" },
                            "usd_rate" => "0.0118", "rate_date" => "2026-12-01",
                            "headcount" => 2, "local_total" => "3000000.50", "usd_total" => "35400.01" } ],
        "by_department" => [ { "department" => { "id" => engineering.id, "name" => "Engineering" },
                               "headcount" => 2, "usd_total" => "35400.01" } ] }
    end

    it "returns the total and the cost by country and by department", :aggregate_failures do
      create(:employee, country: india, department: engineering, current_salary: "1000000")
      create(:employee, country: india, department: engineering, current_salary: "2000000.50")

      get path

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq(expected_breakdown)
    end

    it "returns no total when nobody is active" do
      get path

      expect(response.parsed_body).to eq("headcount" => 0, "usd_total" => nil, "by_country" => [], "by_department" => [])
    end

    it "runs the same number of queries for any number of countries and departments" do
      create(:employee, country: india)
      few = count_queries { get path }
      create_list(:employee, 3)
      many = count_queries { get path }

      expect(many).to eq(few)
    end
  end
end
