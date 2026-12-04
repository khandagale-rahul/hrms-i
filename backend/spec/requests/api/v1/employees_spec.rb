require "rails_helper"

RSpec.describe "Employees API", type: :request do
  def csv_codes
    CSV.parse(response.body.delete_prefix(EmployeeCsv::BOM), headers: true).map { it["Employee code"] }
  end

  describe "GET /api/v1/employees" do
    it "requires a login", :aggregate_failures do
      get "/api/v1/employees"

      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq("error" => "Not logged in")
    end

    context "when logged in" do
      before { log_in }

      it "returns the first 25 employees in code order with page details", :aggregate_failures do
        employees = create_list(:employee, 30)

        get "/api/v1/employees"

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["employees"].pluck("employee_code")).to eq(employees.first(25).map(&:employee_code))
        expect(response.parsed_body["meta"]).to eq("page" => 1, "per_page" => 25, "total_count" => 30, "total_pages" => 2)
      end

      it "leaves the salary history out of the list" do
        create(:salary_change)

        get "/api/v1/employees"

        expect(response.parsed_body["employees"].first).not_to have_key("salary_history")
      end

      it "returns a later page" do
        employees = create_list(:employee, 30)

        get "/api/v1/employees", params: { page: 2 }

        expect(response.parsed_body["employees"].pluck("id")).to eq(employees.last(5).map(&:id))
      end

      it "takes a page size, up to 100", :aggregate_failures do
        create_list(:employee, 3)

        get "/api/v1/employees", params: { per_page: 2 }
        expect(response.parsed_body["meta"]["per_page"]).to eq(2)

        get "/api/v1/employees", params: { per_page: 500 }
        expect(response.parsed_body["meta"]["per_page"]).to eq(100)
      end

      it "returns an empty list past the last page", :aggregate_failures do
        create(:employee)

        get "/api/v1/employees", params: { page: 5 }

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["employees"]).to eq([])
        expect(response.parsed_body["meta"]).to include("page" => 5, "total_count" => 1, "total_pages" => 1)
      end

      it "rejects a page that is not a positive whole number", :aggregate_failures do
        %w[0 -1 abc 1.5].each do |page|
          get "/api/v1/employees", params: { page: }

          expect(response).to have_http_status(:bad_request)
          expect(response.parsed_body).to eq("error" => "Page must be a positive whole number")
        end
      end

      it "returns each employee with names, currency and the salary as a string" do
        employee = create(:employee, :left, current_salary: "54000.5")

        get "/api/v1/employees"

        expect(response.parsed_body["employees"].first).to eq(employee_json(employee))
      end

      def employee_json(employee)
        {
          "id" => employee.id,
          "employee_code" => employee.employee_code,
          "full_name" => employee.full_name,
          "email" => employee.email,
          "job_title" => employee.job_title.name,
          "job_title_id" => employee.job_title_id,
          "department" => employee.department.name,
          "department_id" => employee.department_id,
          "country" => { "code" => employee.country.code, "name" => employee.country.name },
          "country_id" => employee.country_id,
          "currency" => employee.currency.code,
          "current_salary" => "54000.50",
          "status" => "left",
          "hire_date" => employee.hire_date.iso8601,
          "left_on" => employee.left_on&.iso8601
        }
      end

      it "runs the same number of queries for any page size" do
        create_list(:employee, 2)
        few = count_queries { get "/api/v1/employees" }
        create_list(:employee, 20)
        many = count_queries { get "/api/v1/employees" }

        expect(many).to eq(few)
      end
    end
  end

  describe "GET /api/v1/employees with search, filters and sort" do
    before { log_in }

    context "with search and filters" do
      let(:country) { create(:country) }
      let!(:match) { create(:employee, full_name: "Ana Lima", country:) }

      before do
        create(:employee, full_name: "Ana Souza")
        create(:employee, :left, full_name: "Ana Lima", country:)
      end

      it "returns only the matches and counts only them", :aggregate_failures do
        get "/api/v1/employees", params: { q: "ana", country_id: country.id, status: "active" }

        expect(response.parsed_body["employees"].pluck("id")).to eq([ match.id ])
        expect(response.parsed_body["meta"]).to include("total_count" => 1, "total_pages" => 1)
      end
    end

    context "when sorting by salary" do
      let!(:high) { create(:employee, current_salary: "90000.00") }
      let!(:middle) { create(:employee, current_salary: "60000.00") }

      before { create(:employee, current_salary: "40000.00") }

      it "returns the highest first, a page at a time", :aggregate_failures do
        get "/api/v1/employees", params: { sort: "salary", direction: "desc", per_page: 2 }

        expect(response.parsed_body["employees"].pluck("id")).to eq([ high.id, middle.id ])
        expect(response.parsed_body["meta"]).to include("total_count" => 3, "total_pages" => 2)
      end
    end

    it "ignores filter values that are lists or objects", :aggregate_failures do
      employee = create(:employee)

      get "/api/v1/employees?q[]=x&country_id[x]=1&status[]=left"

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["employees"].pluck("id")).to eq([ employee.id ])
    end

    it "runs the same number of queries when sorting by salary" do
      create_list(:employee, 2)
      few = count_queries { get "/api/v1/employees", params: { sort: "salary" } }
      create_list(:employee, 20)
      many = count_queries { get "/api/v1/employees", params: { sort: "salary" } }

      expect(many).to eq(few)
    end
  end

  describe "GET /api/v1/employees.csv" do
    it "requires a login" do
      get "/api/v1/employees.csv"

      expect(response).to have_http_status(:unauthorized)
    end

    context "when logged in" do
      before { log_in }

      it "downloads a CSV file named with today's date", :aggregate_failures do
        get "/api/v1/employees.csv"

        expect(response).to have_http_status(:ok)
        expect(response.media_type).to eq("text/csv")
        expect(response.headers["Content-Disposition"]).to include(%(attachment; filename="employees-#{Date.current.iso8601}.csv"))
      end

      it "includes every employee, not one page" do
        employees = create_list(:employee, 30)

        get "/api/v1/employees.csv"

        expect(csv_codes).to eq(employees.map { it.reload.employee_code })
      end

      it "ignores a page param" do
        create_list(:employee, 3)

        get "/api/v1/employees.csv", params: { page: 2, per_page: 1 }

        expect(csv_codes.size).to eq(3)
      end

      it "runs the same number of queries however many employees there are" do
        create(:employee)
        few = count_queries { get "/api/v1/employees.csv" }
        create_list(:employee, 20)
        many = count_queries { get "/api/v1/employees.csv" }

        expect(many).to eq(few)
      end
    end
  end

  describe "GET /api/v1/employees.csv with search, filters and sort" do
    let(:country) { create(:country) }
    let!(:low) { create(:employee, full_name: "Ana Low", country:, current_salary: "100.00") }
    let!(:high) { create(:employee, full_name: "Ana High", country:, current_salary: "900.00") }
    let(:params) { { q: "ana", country_id: country.id, status: "active", sort: "salary", direction: "desc" } }

    before do
      create(:employee, full_name: "Ana Elsewhere")
      create(:employee, :left, full_name: "Ana Left", country:)
      log_in
    end

    it "returns the same employees in the same order as the list", :aggregate_failures do
      get "/api/v1/employees", params: params.merge(per_page: 100)
      list_codes = response.parsed_body["employees"].pluck("employee_code")
      get "/api/v1/employees.csv", params: params

      expect(csv_codes).to eq([ high, low ].map { it.reload.employee_code })
      expect(csv_codes).to eq(list_codes)
    end
  end

  describe "GET /api/v1/employees/:id" do
    it "requires a login" do
      get "/api/v1/employees/#{create(:employee).id}"

      expect(response).to have_http_status(:unauthorized)
    end

    context "when logged in" do
      before { log_in }

      it "returns the employee", :aggregate_failures do
        employee = create(:employee)

        get "/api/v1/employees/#{employee.id}"

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to include("id" => employee.id, "employee_code" => employee.employee_code, "country_id" => employee.country_id)
      end

      it "returns 404 for an unknown employee", :aggregate_failures do
        %w[0 abc].each do |id|
          get "/api/v1/employees/#{id}"

          expect(response).to have_http_status(:not_found)
          expect(response.parsed_body).to eq("error" => "Employee not found")
        end
      end
    end
  end

  describe "GET /api/v1/employees/:id salary history" do
    let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1)) }

    before do
      log_in
      { "2024-03-01" => "50000.00", "2025-09-01" => "61000.25", "2025-01-01" => "55000.00" }.each do |effective_on, amount|
        create(:salary_change, employee:, amount:, effective_on:)
      end
    end

    it "returns the salary history, newest first, with amounts as strings" do
      get "/api/v1/employees/#{employee.id}"

      expect(response.parsed_body["salary_history"]).to eq(
        [ %w[61000.25 2025-09-01], %w[55000.00 2025-01-01], %w[50000.00 2024-03-01] ].map { |amount, effective_on| { "amount" => amount, "effective_on" => effective_on } }
      )
    end

    it "loads the salary history without a query per change" do
      few = count_queries { get "/api/v1/employees/#{employee.id}" }
      create(:salary_change, employee:, effective_on: Date.new(2025, 12, 1))
      many = count_queries { get "/api/v1/employees/#{employee.id}" }

      expect(many).to eq(few)
    end
  end

  describe "POST /api/v1/employees" do
    let(:country) { create(:country) }
    let(:details) do
      {
        full_name: "Ana Lima",
        email: "ana@example.com",
        country_id: country.id,
        department_id: create(:department).id,
        job_title_id: create(:job_title).id,
        hire_date: "2024-03-01",
        current_salary: "54000.50"
      }
    end

    it "requires a login", :aggregate_failures do
      expect { post "/api/v1/employees", params: { employee: details }, as: :json }.not_to change(Employee, :count)
      expect(response).to have_http_status(:unauthorized)
    end

    context "when logged in" do
      before { log_in }

      it "creates the employee with a generated code", :aggregate_failures do
        post "/api/v1/employees", params: { employee: details }, as: :json

        expect(response).to have_http_status(:created)
        expect(response.parsed_body).to include("id" => Employee.last.id, "employee_code" => Employee.last.employee_code)
      end

      it "returns the new employee, active, with the salary as a string" do
        post "/api/v1/employees", params: { employee: details }, as: :json

        expect(response.parsed_body).to include(
          "full_name" => "Ana Lima", "current_salary" => "54000.50", "currency" => country.currency.code, "status" => "active"
        )
      end

      it "records the salary as the first salary change" do
        post "/api/v1/employees", params: { employee: details }, as: :json

        expect(Employee.last.salary_changes.pluck(:amount, :effective_on)).to eq([ [ BigDecimal("54000.50"), Date.new(2024, 3, 1) ] ])
      end

      it "ignores a status, leaving date or code sent with the details", :aggregate_failures do
        post "/api/v1/employees", params: { employee: details.merge(status: "left", left_on: "2025-01-01", employee_code: "X") }, as: :json

        expect(response).to have_http_status(:created)
        expect(Employee.last).to have_attributes(status: "active", left_on: nil)
      end

      it "returns each field's errors under the field's name", :aggregate_failures do
        post "/api/v1/employees", params: { employee: { full_name: "" } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq(
          %w[full_name email hire_date current_salary].index_with { [ "can't be blank" ] }.merge(%w[country_id department_id job_title_id].index_with { [ "must exist" ] })
        )
      end

      it "rejects a taken email, a future hire date and a salary that isn't positive", :aggregate_failures do
        create(:employee, email: "ana@example.com")
        post "/api/v1/employees", params: { employee: details.merge(email: "ANA@example.com", hire_date: Date.tomorrow.iso8601, current_salary: "0") }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("email" => [ "has already been taken" ], "hire_date" => [ "can't be in the future" ], "current_salary" => [ "must be greater than 0" ])
      end

      it "rejects an unknown country" do
        post "/api/v1/employees", params: { employee: details.merge(country_id: 0) }, as: :json

        expect(response.parsed_body["errors"]).to eq("country_id" => [ "must exist" ])
      end

      it "returns 400 without the employee's details", :aggregate_failures do
        [ {}, { employee: "Ana" } ].each do |params|
          post("/api/v1/employees", params:, as: :json)

          expect(response).to have_http_status(:bad_request)
          expect(response.parsed_body).to eq("error" => "Request is missing employee")
        end
      end
    end
  end

  describe "PATCH /api/v1/employees/:id" do
    let(:employee) { create(:employee, full_name: "Ana Lima", hire_date: Date.new(2024, 3, 1), current_salary: "50000.00") }

    it "requires a login", :aggregate_failures do
      patch "/api/v1/employees/#{employee.id}", params: { employee: { full_name: "Ana Souza" } }, as: :json

      expect(response).to have_http_status(:unauthorized)
      expect(employee.reload.full_name).to eq("Ana Lima")
    end

    context "when logged in" do
      before { log_in }

      it "updates the details and returns the employee", :aggregate_failures do
        job_title = create(:job_title)

        patch "/api/v1/employees/#{employee.id}", params: { employee: { full_name: "Ana Souza", job_title_id: job_title.id } }, as: :json

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to include("full_name" => "Ana Souza", "job_title" => job_title.name, "job_title_id" => job_title.id)
      end

      it "moves the starting salary with a corrected hire date" do
        starting_salary = create(:salary_change, employee:, effective_on: employee.hire_date)

        patch "/api/v1/employees/#{employee.id}", params: { employee: { hire_date: "2024-03-10" } }, as: :json

        expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 10))
      end

      it "ignores the salary, status and leaving date", :aggregate_failures do
        patch "/api/v1/employees/#{employee.id}", params: { employee: { full_name: "Ana Souza", current_salary: "99000", status: "left", left_on: "2025-01-01" } }, as: :json

        expect(response).to have_http_status(:ok)
        expect(employee.reload).to have_attributes(current_salary: BigDecimal("50000"), status: "active", left_on: nil)
      end

      it "returns the errors and keeps the employee unchanged", :aggregate_failures do
        patch "/api/v1/employees/#{employee.id}", params: { employee: { full_name: "", department_id: 0 } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("full_name" => [ "can't be blank" ], "department_id" => [ "must exist" ])
        expect(employee.reload.full_name).to eq("Ana Lima")
      end

      it "rejects a country with a different currency", :aggregate_failures do
        patch "/api/v1/employees/#{employee.id}", params: { employee: { country_id: create(:country).id } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("country_id" => [ "can't change to a country with a different currency" ])
      end

      it "returns 404 for an unknown employee", :aggregate_failures do
        patch "/api/v1/employees/0", params: { employee: { full_name: "Ana Souza" } }, as: :json

        expect(response).to have_http_status(:not_found)
        expect(response.parsed_body).to eq("error" => "Employee not found")
      end
    end
  end
end
