require "rails_helper"

RSpec.describe "Leavings API", type: :request do
  let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1)) }
  let(:path) { "/api/v1/employees/#{employee.id}/leaving" }

  before { create(:salary_change, employee:, amount: "50000.00", effective_on: Date.new(2024, 3, 1)) }

  describe "POST /api/v1/employees/:employee_id/leaving" do
    it "requires a login", :aggregate_failures do
      post path, params: { leaving: { left_on: "2025-06-30" } }, as: :json

      expect(response).to have_http_status(:unauthorized)
      expect(employee.reload).to be_active
    end

    context "when logged in" do
      before { log_in }

      it "marks the employee as left and returns them with their history", :aggregate_failures do
        post path, params: { leaving: { left_on: "2025-06-30" } }, as: :json

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to include("id" => employee.id, "status" => "left", "left_on" => "2025-06-30")
        expect(response.parsed_body["salary_history"].pluck("effective_on")).to eq([ "2024-03-01" ])
      end

      it "returns the date's errors under left_on", :aggregate_failures do
        post path, params: { leaving: { left_on: "2024-01-01" } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("left_on" => [ "must be on or after the hire date (1 March 2024)" ])
        expect(employee.reload).to be_active
      end

      it "refuses an employee who has already left", :aggregate_failures do
        employee.update!(status: "left", left_on: Date.new(2025, 1, 31))

        post path, params: { leaving: { left_on: "2025-06-30" } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("base" => [ "This employee has already left" ])
      end

      it "returns 404 for an unknown employee", :aggregate_failures do
        post "/api/v1/employees/0/leaving", params: { leaving: { left_on: "2025-06-30" } }, as: :json

        expect(response).to have_http_status(:not_found)
        expect(response.parsed_body).to eq("error" => "Employee not found")
      end

      it "returns 400 without the leaving", :aggregate_failures do
        [ {}, { leaving: "2025-06-30" } ].each do |params|
          post(path, params:, as: :json)

          expect(response).to have_http_status(:bad_request)
        end
      end
    end
  end
end
