import time
from urllib.parse import uses_relative
from selenium import webdriver
import openpyxl as xl
import os
import win32com.client
import customtkinter
#import undetected_chromedriver as uc
from adodbapi.apibase import cvtString
from openpyxl import load_workbook
from selenium import webdriver
#from pystealth import PyStealth
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from webdriver_manager.chrome import ChromeDriverManager
from selenium.webdriver.common.keys import Keys
from datetime import date
from datetime import datetime
from selenium.webdriver.chrome.service import Service
#from selenium_stealth import stealth

file = "Fidelity.xlsx"
filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\"

root = customtkinter.CTk()

def clicksel():
    root.destroy()

def GUIView():
    #customtkinter.set_appearance_mode("light")
    customtkinter.set_appearance_mode("dark")
    customtkinter.set_default_color_theme("dark-blue")
    root.geometry("600x350")
    frame = customtkinter.CTkFrame(master=root)
    frame.pack(pady=20,padx=60, fill="both", expand=True)

    label = customtkinter.CTkLabel(master = frame, text ="WebScrapper for Banking Information",font=("Roboto",24))
    label.pack(pady=12, padx=10)

    Listing = ["Chase and BoA","Chase Bank", "BOA Cotina", "HSA BOA", "Chase Cotina", "Fidelity","State Farm IRA","Principal","MESP 529","Old National"]
    #Listing = ["Chase and BoA", "Chase Bank", "BOA Cotina", "HSA BOA", "Chase Cotina", "Fidelity", "State Farm IRA", "Principal", "MESP 529", "End of Month Pull", "Barclay Old Navy", "Target", "Kohls", "JCPenny"]
    optionmenu_1 = customtkinter.CTkOptionMenu(master = frame, values=Listing, font=("Roboto",30))
    optionmenu_1.pack(pady=12, padx=10)
    optionmenu_1.set("Select Site to Scrape")

    optionmenu_2 = customtkinter.CTkOptionMenu(master = frame, values=["Hp Laptop","Virtual"], font=("Roboto",20))
    optionmenu_2.pack(pady=12, padx=10)
    optionmenu_2.set("Select Computer you are using")

    radiobutton_var = customtkinter.IntVar(value=1)
    radiobutton_1 = customtkinter.CTkRadioButton(master=frame, variable=radiobutton_var, value=1, text="Hp Laptop")
    radiobutton_1.pack(pady=10, padx=10)
    radiobutton_2 = customtkinter.CTkRadioButton(master=frame, variable=radiobutton_var, value=2, text="Virtual")
    radiobutton_2.pack(pady=10, padx=10)

    button = customtkinter.CTkButton(master = frame, text ="Start Scraper", command = clicksel)
    button.pack(pady=12, padx=10)
    root.mainloop()
    return optionmenu_1.get(),radiobutton_var.get()
def removefile(filename):
    # If file exists, delete it.
    if os.path.isfile(filename):
        os.remove(filename)
    else:
        # If it fails, inform the user.
        print("Error: %s file not found" % filename)
def copynpaste(linkselect, sheetname):
    time.sleep(4)
    linkselect.send_keys(Keys.CONTROL, 'a')  # select all the text
    linkselect.send_keys(Keys.CONTROL, 'c')  # copy it
    process_workbook(filelocation + file, sheetname)
def worksheetcopyab(srcFile, toFile, srcwksht,towksht):
    # Open up both excel files in order to initiate a copy
    print("Copying data from "+ srcFile + " to " + toFile)
    xol = win32com.client.Dispatch("Excel.Application")  # instantiate excel app
    xol.Visible = True
    xl = win32com.client.Dispatch("Excel.Application")  # instantiate excel app
    xl.Visible = True
    wb = xl.Workbooks.Open(toFile)
    ws = wb.Worksheets(towksht)
    wob = xol.Workbooks.Open(srcFile)
    wos = wob.Worksheets(srcwksht)
    wos.select
    wos.Range("A1:AA500").select
    wos.Range("A1:AA500").copy
    wos.Copy
    xol.Selection.Copy(Destination=wb.Worksheets(towksht).Range("A1"))
    time.sleep(5)
    wb.save
    xol.Application.Quit()
    xl.Application.Quit()
    time.sleep(5)
    # Delete the Barclay file that was created
    removefile(srcFile)
def elementclicker(Webpage, XpathFilter,  SrchCriteria, SrchAttrib, Itercount, JavaClick):
    time.sleep(1)
    print("Initiating Element Clicker for Search Criteria: " + SrchCriteria)
    links = Webpage.find_elements("xpath", XpathFilter)
    i = 1
    for link in links:
        if SrchCriteria in link.get_attribute(SrchAttrib):
            print("found link iteration " + str(Itercount) + " of: " + link.get_attribute(SrchAttrib))
            if i == Itercount:
                if JavaClick:
                    Webpage.execute_script("arguments[0].click();", link)
                else:
                    link.click()
                break
            i = i + 1
    time.sleep(1)
    #innerHTML will search for text on the actual webpage
    #class will search for a particular class name
    #Xpath can be //button, //* all elements, //a[@href] for all h references
def elementselector(Webpage, XpathFilter,  SrchCriteria, SrchAttrib):
    time.sleep(1)
    print("Initiating Element Selector for Search Criteria: " + SrchCriteria)
    links = Webpage.find_elements("xpath", XpathFilter)
    i = 1
    t = 0
    for link in links:
        if SrchCriteria in link.get_attribute(SrchAttrib):
            print("found link Selector"  + " of: " + SrchCriteria)
            t=1
            return link
            break
    if t==0:
        print("I could not find selector link for: " + SrchCriteria + ". Check Xpath filter and srchcriteria")
    time.sleep(1)
    #innerHTML will search for text on the actual webpage
    #class will search for a particular class name
    #Xpath can be //button, //* all elements, //a[@href] for all h references

def dropdownselectorbyID(drv,IDname, selecttext):
    # 1. Open the dropdown
    mds_select = WebDriverWait(drv, 10).until(
        EC.presence_of_element_located((By.ID, IDname))
    )
    trigger = mds_select.shadow_root.find_element(By.CSS_SELECTOR,
                                                  "button, input, [role='combobox'], .mds-select__input")
    trigger.click()
    time.sleep(0.8)  # Wait for animation/portal to open

    # 2. Recursively search all Shadow DOMs for "Year to date" and trigger full mouse events
    js_select_ytd = """
    function findAndClick(root, targetText) {
        let foundTexts = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let node = walker.currentNode;

        while (node) {
            // If this node has its own shadowRoot, search inside it first
            if (node.shadowRoot) {
                const res = findAndClick(node.shadowRoot, targetText);
                foundTexts = foundTexts.concat(res.foundTexts);
                if (res.clicked) return { clicked: true, foundTexts };
            }

            // Check leaf elements or option containers matching the target text
            const text = (node.textContent || "").trim();
            if (text && node.children.length === 0) {
                foundTexts.push(text);
                if (text.toLowerCase() === targetText.toLowerCase()) {
                    // Walk up to the clickable option/button wrapper if needed
                    const clickable = node.closest('[role="option"], mds-select-option, button, li') || node;
                    ['mousedown', 'mouseup', 'click'].forEach(evtType => {
                        clickable.dispatchEvent(new MouseEvent(evtType, {
                            bubbles: true,
                            cancelable: true,
                            composed: true,
                            view: window
                        }));
                    });
                    return { clicked: true, foundTexts };
                }
            }
            node = walker.nextNode();
        }
        return { clicked: false, foundTexts };
    }

    return findAndClick(document, arguments[0]);
    """
    result = drv.execute_script(js_select_ytd, selecttext)
    print("Clicked:", result["clicked"])
    print("Visible texts found:", [t for t in result["foundTexts"] if len(t) < 40])



def deleteandrecreate(filename,sheetname):
    wb=load_workbook(filename)
    ws= wb[sheetname]
    wb.remove(wb[sheetname])
    wb.create_sheet(title=sheetname)
    wb.save(filename)
def credretrieve(cred,filename):
    wb=load_workbook(filename)
    ws= wb["PW"]
    i = 1
    while i < 30:
        excelCell = ws.cell(i,1).value
        if excelCell == cred:
            break
        i+=1
    exceluser = ws.cell(i,2).value
    excelpass = ws.cell(i,3).value
    wb.close()
    print(exceluser)
    print(excelpass)
    return exceluser, excelpass
def process_workbook(filename, sheetname):
    # this requires pip install pywin32
    # open up excel to make it visible
    deleteandrecreate(filename,sheetname)
    xl = win32com.client.Dispatch("Excel.Application")  # instantiate excel app
    xl.Visible = True
    wb = xl.Workbooks.Open(filename)
    ws= wb.Worksheets(sheetname)
    ws.select
    ws.Range("A1").select
    ws.paste
    wb.save
    xl.Application.Quit()
#def engagestealth():
#    options = Options()
#    options.add_argument("start-maximized")
#    options.add_experimental_option("excludeSwitches", ["enable-automation"])
#    options.add_experimental_option('useAutomationExtension', False)
#    s = Service(
#        #Homeenv + '.wdm\\drivers\\chromedriver\\win64\\120.0.6099.109\\chromedriver-win32\\chromedriver.exe')
#        Homeenv + '.wdm\\drivers\\chromedriver\\win64\\136.0.7103.92\\chromedriver-win64\\chromedriver.exe')
#    driver = webdriver.Chrome(service=s, options=options)
#    # Selenium Stealth settings
#    stealth(driver,
#            languages=["en-US", "en"],
#            vendor="Google Inc.",
#            platform="Win32",
#            webgl_vendor="Intel Inc.",
#            renderer="Intel Iris OpenGL Engine",
#            fix_hairline=True,
#            )
#    return driver
def chase(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(6)
    # get through login requirements
    'Switch over to login frame'
    #driver.switch_to.frame("logonbox")
    print(webpage)
    print(driver.title)
    LoginName = driver.find_element("id","userId-text-input-field")
    #LoginName.clear()
    cred = credretrieve("Chase Aaron", filelocation + file)
    LoginName.send_keys(cred[0])
    Pword = driver.find_element("id","password-text-input-field")
    #Pword.clear()
    Pword.send_keys(cred[1])
    time.sleep(2)

    SubmitButton = driver.find_element("id", "signin-button")
    SubmitButton.click()
    site = int(input("Manually confirm and enter a number to continue: "))
    # driver.switch_to.defaultContent()
    # Switch selenium to new page 0 is the 1st tab 1 = second tab
    time.sleep(5)
    driver.switch_to.window(driver.window_handles[0])
    print(driver.title)

    # Copy all of the account positions to excel
    mylnk = driver.find_element("id", "requestAccounts")
    copynpaste(mylnk, 'ChasePos')
    time.sleep(3)
    # Have to refresh to clear previous selection
    driver.refresh()
    time.sleep(2)

    # get Checking Data
    driver.get("https://secure.chase.com/web/auth/dashboard#/dashboard/summary/63017334/DDA/CHK")
    time.sleep(4)
    mylnk = driver.find_element("id", "requestAccounts")
    copynpaste(mylnk, 'ChaseCheck')
    time.sleep(4)

    # get Savings Data
    # Go back to accounts page
    driver.get("https://secure.chase.com/web/auth/dashboard#/dashboard/summary/63846602/DDA/SAV")
    time.sleep(2)
    mylnk = driver.find_element("id", "requestAccounts")
    copynpaste(mylnk,'ChaseSavings')
    time.sleep(4)

    # get Credit Card Data
    driver.get("https://secure.chase.com/web/auth/dashboard#/dashboard/overview/index;flyout=accountSummary,991792665,CARD,BAC,microApp")
    time.sleep(4)
    # Change Dropdown Selection
    driver.switch_to.window(driver.window_handles[0])
    time.sleep(6)
    # Trigger dropdown bar and the click on selection
    dropdownselectorbyID(driver, "ACTIVITY-header-selector-label", "All transactions")
    mylnk = driver.find_element("id", "payCard-button")
    copynpaste(mylnk,'ChaseCredit')

    # get Chase Sapphire Card Data
    driver.get("https://secure.chase.com/web/auth/dashboard#/dashboard/overview/index;flyout=accountSummary,1057336734,CARD,BAC,microApp")
    time.sleep(4)
    # Change Dropdown Selection
    driver.switch_to.window(driver.window_handles[0])
    time.sleep(6)
    # Trigger dropdown bar and the click on selection
    dropdownselectorbyID(driver, "ACTIVITY-header-selector-label", "All transactions")
    mylnk = driver.find_element("id", "payCard-button")
    copynpaste(mylnk,'ChaseSapphire')
def chaseCotina(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(6)
    # get through login requirements
    'Switch over to login frame'
    print(webpage)
    print(driver.title)
    LoginName = driver.find_element("id","userId-text-input-field")
    cred = credretrieve("Chase Cotina", filelocation + file)
    LoginName.send_keys(cred[0])
    Pword = driver.find_element("id","password-text-input-field")
    Pword.send_keys(cred[1])
    time.sleep(2)

    SubmitButton = driver.find_element("id", "signin-button")
    SubmitButton.click()
    site = int(input("Manually confirm and enter a number to continue: "))
    # driver.switch_to.defaultContent()
    # Switch selenium to new page 0 is the 1st tab 1 = second tab
    time.sleep(5)
    driver.switch_to.window(driver.window_handles[0])
    print(driver.title)

    # get Credit Card Data
    driver.get("https://secure.chase.com/web/auth/dashboard#/dashboard/overview/index;flyout=accountSummary,1101461894,CARD,BAC,microApp")
    time.sleep(4)
    # Change Dropdown Selection
    driver.switch_to.window(driver.window_handles[0])
    time.sleep(6)
    # Trigger dropdown bar and the click on selection
    dropdownselectorbyID(driver, "ACTIVITY-header-selector-label", "All transactions")
    mylnk = driver.find_element("id", "payCard-button")
    copynpaste(mylnk,'ChaseCot')

def OldNational(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(6)
    # get through login requirements
    'Switch over to login frame'
    print(webpage)
    print(driver.title)
    elementclicker(driver, "//button", "Login", "innerHTML", 1, True)
    LoginName = driver.find_element("name","userid")
    cred = credretrieve("Old National", filelocation + file)
    LoginName.send_keys(cred[0])
    time.sleep(2)
    Pword = driver.find_element("name","password")
    Pword.send_keys(cred[1])
    time.sleep(2)
    # This time get the second instnace of the Login button
    elementclicker(driver, "//button", "Login", "innerHTML", 2, True)
    site = int(input("Manually confirm and enter a number to continue: "))
    time.sleep(2)
    driver.get("https://onlinebanking.oldnational.com/dbank/live/app/home/olb/history?accountId=D0")
    time.sleep(8)
    #Need to switch to the iframe that holds the table
    driver.switch_to.frame(0)
    mylnk = driver.find_element("id", "download-transactions-button")
    copynpaste(mylnk,'OldNational')

def BOA(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(4)
    print(webpage)
    print(driver.title)
    # get through login requirements
    LoginName = driver.find_element("name", "oid")
    #LoginName.clear()
    cred = credretrieve("BOA Cotina", filelocation + file)
    LoginName.send_keys(cred[0])
    Pword = driver.find_element("name", "pass")
    #Pword.clear()
    Pword.send_keys(cred[1])
    time.sleep(2)

    elementclicker(driver, "//button", "Log in", "innerHTML", 1, True)
    site = input("Manually go through auth code and then continue here with a number: ")

    time.sleep(6)
    # Set driver to resulting website change
    driver.switch_to.window(driver.window_handles[0])
    print(driver.title)
    mylnk = driver.find_element("name", "CCA_seeAllTransactions")
    # Since this webpage is Javascript, I couldnot just use the click operation
    driver.execute_script("arguments[0].click();", mylnk)

    TDte = date.today().day

    if 1 == 1:
        print("Selected Latest Data")
    else:
        #Try to select by last statement
        TMth = datetime.now().strftime('%B')
        TYr = str(date.today().year)
        Selector = TMth + " 20, " + TYr
        print(Selector)
        select = Select(driver.find_element("id", "goto_select_trans_top"))
        select.select_by_visible_text(Selector)

    # We have to regain the element bucause the execute script makes the prior element stale
    src_elem = driver.find_element("name", "sort_by_date")
    copynpaste(src_elem,'BoA')
def HSA(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(6)
    print(webpage)
    print(driver.title)
    # get through login requirements
    LoginName = driver.find_element("name", "ctl00$ctl00$PageContent$Body$LoginPageCustomContent$ctl01$txtUsername$ctl01")
    LoginName.clear()
    cred = credretrieve("HSA BOA", filelocation + file)
    LoginName.send_keys(cred[0])
    SubmitButton = driver.find_element("id", "ctl00_ctl00_PageContent_Body_LoginPageCustomContent_ctl01_btnNext_panel")
    SubmitButton.click()
    time.sleep(4)
    Pword = driver.find_element("id", "ctl00_ctl00_PageContent_Body_LoginPageCustomContent_ctl01_txtPassword_ctl02")
    Pword.clear()
    Pword.send_keys(cred[1])
    SubmitButton = driver.find_element("id", "ctl00_ctl00_PageContent_Body_LoginPageCustomContent_ctl01_btnLogin_panel")
    SubmitButton.click()
    print(driver.title)
    time.sleep(2)
    # Switch over to Popup frame in order to close it frame EV1Popup is the ID of the frame
    #driver.switch_to.frame("Ev1Popup")
    #print(driver.title)
    #mylnk = driver.find_element("id", "ctl00_TitlePlace_imgClose")
    #mylnk.click()
    #time.sleep(3)
    # Switch back to regular window
    site = input("Enter in a number to continue after clearing popup menu")

    driver.switch_to.window(driver.window_handles[0])
    elementclicker(driver,"//a[@href]","Cash Account","innerHTML",1,False)
    # justselect any button
    src_elem = driver.find_element("id", "ctl00_ctl00_ctl00_ctl00_ctl00_PageContent_Body_Body_Body_RightPanel_btnExport_panel")
    copynpaste(src_elem, 'HSA')
def Fidelity(webpage,driver):

    # Open chosen webpage
    driver.get(webpage)
    time.sleep(6)
    LoginName = driver.find_element("id", "dom-username-input")
    LoginName.clear()
    cred = credretrieve("Fidelity", filelocation + file)
    LoginName.send_keys(cred[0])

    Pword = driver.find_element("id", "dom-pswd-input")
    Pword.clear()
    Pword.send_keys(cred[1])

    elementclicker(driver, "//button", "Log in", "innerHTML", 1, False)
    #site = int(input("Manually Login and type a number to continue"))
    time.sleep(5)
    # Submit sent text code button
    #elementclicker(driver, "//button", "Text me the code", "innerHTML", 1, False)
    #site = int(input("Enter in a number to continue"))
    #time.sleep(3)
    elementclicker(driver, "//a[@href]", "Positions ", "innerHTML", 1, True)
    time.sleep(3)
    elementclicker(driver,"//button","posweb-grid_top-download-button pvd-btn btn-anchor posweb-metrics","class",1,True)
    print("Opening Fidelity menu...")
    menu_button = WebDriverWait(driver, 20).until(
        EC.element_to_be_clickable((
            By.CSS_SELECTOR,
            "#posweb-grid_top-kebab_popover-button s-root button"
        ))
    )
    menu_button.click()
    print("Fidelity menu opened!")
    print("Looking for Download option...")
    download_option = WebDriverWait(driver, 20).until(
        EC.element_to_be_clickable((
            By.CSS_SELECTOR,
            "li.kebab-menu-download"
        ))
    )
    download_option.click()
    print("Download option clicked!")
    time.sleep(3)
    #donelogingin = int(input("Manually hit the download icon and Press 1 when done:  "))
    d = datetime.now()
    location = "C:" + "\\" + "Users" + "\\" + "akdsh" + "\\" + "Downloads" + "\\"
    filename = d.strftime("Portfolio_Positions_%b-%d-%Y.csv")
    sheetname = d.strftime("Portfolio_Positions_%b-%d-%Y")
    worksheetcopyab(location + filename,filelocation + file,sheetname,"FidPositions")

    SubmitButton = driver.find_element("id", "portsum-tab-activity")
    SubmitButton.click()
    time.sleep(4)
    links = driver.find_elements("xpath", "//button")
    time.sleep(1)
    for link in links:
        if "ao-download-dropdown-option" in link.get_attribute("class"):
            print("found history link")
            print(link.get_attribute("class"))
            driver.execute_script("arguments[0].click();", link)
            break
    links = driver.find_elements("xpath", "//a[@href]")
    for link in links:
        if "Download as CSV" in link.get_attribute("innerHTML"):
            link.click()
            break

    donelogingin = int(input("Manually hit the download icon and Press 1 when done:  "))
    d = datetime.now()
    location = "C:" + "\\" + "Users" + "\\" + "akdsh" + "\\" + "Downloads" + "\\"
    filename = "Accounts_History.csv"
    sheetname = "Accounts_History"
    worksheetcopyab(location + filename,filelocation + file,sheetname,"FidTrans")
def FidelityManualDownload():
    d = datetime.now()
    location = "C:" + "\\" + "Users" + "\\" + "akdsh" + "\\" + "Downloads" + "\\"
    filename = d.strftime("Portfolio_Positions_%b-%d-%Y.csv")
    sheetname = d.strftime("Portfolio_Positions_%b-%d-%Y")
    worksheetcopyab(location + filename,filelocation + file,sheetname,"FidPositions")
    d = datetime.now()
    location = "C:" + "\\" + "Users" + "\\" + "akdsh" + "\\" + "Downloads" + "\\"
    filename = "Accounts_History.csv"
    sheetname = "Accounts_History"
    worksheetcopyab(location + filename,filelocation + file,sheetname,"FidTrans")

def Barclay(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(4)
    print(webpage)
    print(driver.title)
    # get through login requirements
    'Switch over to login frame'
    driver.switch_to.frame("login-iframe")
    print(webpage)
    print(driver.title)
    #LoginName = driver.find_element("name","uxLoginForm.username")
    #LoginName.clear()
    cred = credretrieve("Barclay Old Navy", filelocation + file)
    #LoginName.send_keys(cred[0])
    Pword = driver.find_element("id","password")
    Pword.clear()
    Pword.send_keys(cred[1])

    time.sleep(2)
    SubmitButton = driver.find_element("id", "loginButton")
    SubmitButton.click()
    time.sleep(5)

    # Go to the activity page so you can select a range to download to a spreadsheet
    driver.get("https://www.barclaycardus.com/servicing/activity")
    SubmitButton = driver.find_element("id", "download")
    SubmitButton.click()
    FrmDate = driver.find_element("id","downloadFromDate_input")
    FrmDate.clear()
    # Create date ranges based on current date and calculations
    if str(date.today().month) != 1:
        FMth = "01"
    else:
        FMth = str(date.today().month-1)
    FDte= "01"
    FYr= str(date.today().year)[-2:]
    TMth= str(date.today().month)
    TDte= str(date.today().day)
    TYr= str(date.today().year)[-2:]

    FromD = FMth + "/" + FDte + "/" + FYr
    ToD = TMth + "/" + TDte + "/" + TYr
    # This is the name of the file that is downloaded from the site
    filename = Homeenv + "Downloads" + "\\" + "CreditCard_20"+FYr+FMth+FDte+"_20"+TYr+TMth+TDte+".csv"
    FrmDate.send_keys(FromD)
    ToDate = driver.find_element("id","downloadToDate_input")
    ToDate.clear()
    ToDate.send_keys(ToD)
    SubmitButton = driver.find_element("id", "submit_download")
    SubmitButton.click()
    time.sleep(6)
    worksheetcopyab(filename,filelocation + file, "CreditCard_20"+FYr+FMth+FDte+"_20"+TYr+TMth+TDte,'Barclay' )
def Target(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(4)
    print(webpage)
    print(driver.title)
    cred = credretrieve("Target", filelocation + file)
    #dol = int(input("manually enter cred and then enter number to cont: "))
    LoginName = driver.find_element("id", "username")
    #Enter in username one letter at a time so they wont think this is a bot
    for i in cred[0]:
        LoginName.send_keys(i)
        time.sleep(1)
    time.sleep(4)
    Pword = driver.find_element("id", "password")
    #Enter in username one letter at a time so they wont think this is a bot
    for i in cred[1]:
        Pword.send_keys(i)
        time.sleep(1)
    time.sleep(2)
    SubmitButton = driver.find_element("id", "btnLogin")
    SubmitButton.click()
    #time.sleep(2)
    dol = int(input("manually submit and then enter a number: "))
    # Go to the statements page so you can select a range to download to a spreadsheet
    driver.get("https://rcam.target.com/Secure#/Transaction")
    time.sleep(4)
    mylnk = driver.find_element("id", "exportResults")
    copynpaste(mylnk,'Target')
def Kohls(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(4)
    print(webpage)
    print(driver.title)
    # get through login requirements
    LoginName = driver.find_element("id", "username")
    cred = credretrieve("Kohls", filelocation + file)
    #LoginName.send_keys(cred[0])
    # Enter in username one letter at a time so they wont think this is a bot
    for i in cred[0]:
        LoginName.send_keys(i)
        time.sleep(1)
    time.sleep(4)
    Pword = driver.find_element("id", "password")
    #Pword.send_keys(cred[1])
    for i in cred[1]:
        Pword.send_keys(i)
        time.sleep(1)
    time.sleep(2)
    SubmitButton = driver.find_element("id", "login")
    SubmitButton.click()

    site = int(input("Enter a number to continue once you are fully logged in "))
    # Switch to Order History
    driver.get("https://www.kohls.com/myaccount/v2/order-history.jsp")
    driver.switch_to.window(driver.window_handles[0])
    time.sleep(5)

    # justselect any Link

    links = driver.find_elements("xpath", "//a[@href]")
    for link in links:
          if "Orders" in link.get_attribute("innerHTML"):
            print("found Orders")
            copynpaste(link, 'Kohls')
            break
    # Need to sign out so next session starts like the last one
    time.sleep(5)
    SubmitButton = driver.find_element("id", "utility-nav")
    SubmitButton.click()
    time.sleep(3)
    SubmitButton = driver.find_element("id", "button-baseLogOut")
    SubmitButton.click()
def JcPenney(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(10)
    driver.switch_to.window(driver.window_handles[0])
    print(webpage)
    print(driver.title)

    time.sleep(2)
    LoginName = driver.find_element("id", "userId")
    LoginName.clear()
    cred = credretrieve("JCPenny", filelocation + file)
    LoginName.send_keys(cred[0])
    time.sleep(4)
    Pword = driver.find_element("id", "password")
    Pword.clear()
    Pword.send_keys(cred[1])
    time.sleep(2)

    SubmitButton = driver.find_element("id", "secure-login")
    SubmitButton.click()
    time.sleep(6)
    elementclicker(driver, "//button", "GOT IT!", "innerHTML", 1, False)
    site = int(input("at this time you need to manually log in because it is not accepting auto type in.  Press 1 when done: "))

    elementclicker(driver, "//button", "ACTIVITY", "innerHTML", 1, False)
    links = driver.find_elements("xpath", "//button")
    for mylnk in links:
          if "View All Activity" in mylnk.get_attribute("innerHTML"):
            print("View all Activity button")
            copynpaste(mylnk,'JCPenney')
            break
def StateFarmIRA(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(3)
    print(webpage)
    print(driver.title)
    # get through login requirements
    # Manually log in for now until I can get this fixed

    elementclicker(driver,"//a","Log in","innerHTML",1,True)
    LoginName = driver.find_element("name", "username")
    # Need to use Javascript to write to these fields
    cred = credretrieve("State Farm IRA", filelocation + file)
    LoginName.send_keys(cred[0])
    #driver.execute_script("arguments[0].value = " + cred[0],LoginName)
    SubmitButton = driver.find_element("id", "submitButton")
    SubmitButton.click()
    time.sleep(5)
    Passwrd = driver.find_element("name", "password")
    Passwrd.send_keys(cred[1])
    SubmitButton.click()
    #driver.execute_script("arguments[0].value = "+ cred[1], Passwrd)
    time.sleep(2)
    site = input("Manually press login button then enter a number to continue")

    print("Waiting at least 3 seconds for it to continue through login and verify identity")
    time.sleep(3)

    # I had to manually do this one to find a link that I can issue the screen copy command against
    links = driver.find_elements("xpath", "//a[@href]")
    i = 1
    for link in links:
        if "bills" in link.get_attribute("innerHTML"):
            print("found link")
            copynpaste(link, 'StateFarmIRA')
            break
def Principal(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(3)
    #elementclicker(driver, "//a[@href]", "Log in", "innerHTML", 1, False)
    time.sleep(3)
    print(webpage)
    print(driver.title)
    LoginName = driver.find_element("id", "input28")
    LoginName.clear()
    cred = credretrieve("Principal", filelocation + file)
    LoginName.send_keys(cred[0])
    elementclicker(driver,"//input","button button-primary","class",1,True)
    time.sleep(3)
    Pword = driver.find_element("id", "input62")
    Pword.clear()
    Pword.send_keys(cred[1])
    elementclicker(driver,"//input","button button-primary","class",1,True)
    time.sleep(2)
    site = int(input("Press 1 after entering in the 2 factor code: "))
    # I had to manually do this one to find a link that I can issue the screen copy command against
    link = elementselector(driver, "//*", "Link a new account", "innerHTML")
    copynpaste(link, '401KCotina')
    driver.get("https://secure05.principal.com/RetirementServiceCenter/memberview?page_name=accounthistorysummary&contract_num=370154&id_num=uJ9EcXgqUTOxy4_7ZDqOjg==")
    time.sleep(5)
    link = elementselector(driver, "//*", "Account history", "innerHTML")
    copynpaste(link, '401CoContrib')
    elementclicker(driver, "//a[@href]", "Log out", "innerHTML", 1, True)
def MESP(webpage,driver):
    # Open chosen webpage
    driver.get(webpage)
    time.sleep(4)
    print(webpage)
    print(driver.title)
    print("Manually Log in")
    #LoginName = driver.find_element("name", "username")
    #LoginName.clear()
    cred = credretrieve("MESP 529", filelocation + file)
    #LoginName.send_keys(cred[0])
    #Pword = driver.find_element("name", "Password")
    #Pword.clear()
    #Pword.send_keys(cred[1])
    #elementclicker(driver,"//button","Next","innerHTML",1,True)



    #elementclicker(driver,"//button","Log On","innerHTML",1,True)
    site = input("Manually press login button then enter a number to continue")
    elementclicker(driver,"//button","View Details","innerHTML",1,True)

    src_elem = driver.find_element("id", "irrBtn")
    copynpaste(src_elem,'MESPGavin')
    # Go back to main page and get gabis stuff
    driver.get("https://www.michigan-529.com/midtpl/al/list.cs")
    # Need to get second iteration this time
    elementclicker(driver,"//button","View Details","innerHTML",2,True)

    src_elem = driver.find_element("id", "irrBtn")
    copynpaste(src_elem,'MESPGabi')
    # Go back to main page and get gabis stuff
    driver.get("https://www.michigan-529.com/midtpl/al/list.cs")
    links = driver.find_elements("xpath", "//button")

def main(s):
    [print(s)]
    # prior to this you need to implement the following pip installs
    # pip install -U selenium
    # pip install webdriver-manager
    # python -m pip install pywin32
    # pip install openpyxl
    # pip install selenium-stealth
    # pip install customtkinter
    # pip install undetected - chromedriver
    options = Options()
    # show browser window
    options.add_experimental_option("detach",True)

    # maximize window
    # driver.maximize_window()

    # Set the path to the Chrome executable
    service = Service(r"C:\Users\akdsh\PycharmProjects\HomePythonPrograms\venv\chromedriver.exe")  # or Service("/path/to/chromedriver")
    options.add_argument(r"user-data-dir=C:\ChromeProfile")
    options.add_argument("--profile-directory=Default")
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_argument("--log-level=3")
    options.add_argument("--disable-logging")
    options.add_experimental_option("excludeSwitches", ["enable-logging"])
    # Choose which site to scrap
    if s == "Chase Bank":
        # Retain cookies from session to session by using default user profile. This requires you to have Chrome first closed
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        #driver = webdriver.Chrome(options=options)
        chase("https://www.chase.com/", driver)
    elif s == "BOA Cotina":
        # Create Webdriver
        driver = webdriver.Chrome(options=options)
        BOA("https://www.bankofamerica.com/", driver)
    elif s == "Chase Cotina":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        chaseCotina("https://www.chase.com/", driver)
    elif s == "HSA BOA":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        HSA("https://myhealth.bankofamerica.com/Login.aspx?ReturnUrl=%2f", driver)
    elif s == "Fidelity":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        #driver = uc.Chrome(headless=True, use_subprocess=True)
        Fidelity("https://digital.fidelity.com/prgw/digital/login/full-page", driver)
        #FidelityManualDownload()
    elif s == "Old National":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        OldNational("https://www.oldnational.com/digital-banking/", driver)


    elif s == "Barclay Old Navy":
        options.add_argument("--user-data-dir=" + Homeenv + "AppData\\Local\\Google\\Chrome\\User Data")
        options.add_argument("--profile-directory=Default")
        # Create Webdriver
        driver = webdriver.Chrome(options=options)
        Barclay("https://cards.barclaycardus.com/", driver)
    elif s ==  "Kohls":
        # Create Webdriver
        driver = webdriver.Chrome()
        #PyStealth.setup_selenium(driver)
        Kohls("https://credit.kohls.com/ecs/auth/?cid=AAAA4151001", driver)
    elif s == "Target":
        options.add_argument("--user-data-dir=" + Homeenv + "AppData\\Local\\Google\\Chrome\\User Data")
        options.add_argument("--profile-directory=Default")
        # Create Webdriver
        driver = webdriver.Chrome(options=options)
        Target("https://rcam.target.com/#/", driver)
    elif s == "JCPenny":
        driver = webdriver.Chrome(options=options)
        JcPenney("https://jcpenney.syf.com/accounts/login/?token=eyJraWQiOiIyMTZiMTQzMC1mOTc2LTQ1NTktYjRhZi0yMzc3OWExODdjM2YiLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJwMHNmbERkMGpZVWNFdVpOOUlydkNwNk1WQWF5QmlkbSIsImludGVyYWN0aW9uSWQiOiI0ODA3NTVjNi02ZTcxLTQyYTEtYWJkZi1iMTJlYjJhOWU4OGMiLCJyZXR1cm5UbyI6Imh0dHBzOlwvXC93d3cuc3luY2hyb255LmNvbVwvYWNjb3VudHNcLz9jbGllbnQ9amNwZW5uZXkiLCJpc3MiOiJhdXRoLnN5Zi5jb20iLCJleHAiOjE3MDQ0MTc5OTMsImlhdCI6MTcwNDQxNzk2MywianRpIjoiZWUyYWNlMzctMjYxZi00NzhmLTk1ZGQtYzQ3MjNlZWMwMDc0In0.Qro23fDAIetOtSmDRP4ceGDLoRLSI6fvEknQQ1XFO0DVo7nVMnatmdlxmgIpvLGI4UdloaPRd8dCmk7nGlnlxqJAgTWrQlYVL5IhjfCf7lmp6Q2xipZaEdzMnwWWe-0mceYnE8Eg8emELVZemsdGc5y3Mko5dG1W0zB6T3S3FV7wtfK2GoG1scKNa61Pe00GmDlqaVRYumwRbNklB5-CGmEGvx9u0ib_K9s9NG_EnWdVov9tgRz0ICTBNMIeDfEzwaBwLgCUwUaGMyft0ZqzwutXrh6HLNZkrM8ywKQzYRZhQo7GBrC7cT7IAqLhW8d38ut0iCQ0cdoVsikQM1ZKhA&ui_locales=en", driver)
    elif s == "State Farm IRA":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        StateFarmIRA("https://www.statefarm.com/finances", driver)
    elif s == "Principal":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        #driver = engagestealth()

        Principal("https://accounts.principal.com/app/bookmark/0oadm2qe1orihoKba5d7/login", driver)
        #Principal("https://www.principal.com/", driver)
    elif s == "MESP 529":
        # Create Webdriver
        driver = webdriver.Chrome(service=service, options=options)
        MESP("https://www.michigan-529.com/midtpl/auth/ll.cs", driver)
    elif s == "Chase and BoA":
        driver = webdriver.Chrome(service=service, options=options)
        chase("https://www.chase.com/", driver)
        driver = webdriver.Chrome(service=service, options=options)
        BOA("https://www.bankofamerica.com/", driver)
    elif s == "End of Month Pull":
        #Fidelity
        driver = webdriver.Chrome(options=options)
    else:
        quit()
    # Close the driver window
    driver.quit()

sitedes = GUIView()
print(sitedes[1])
if sitedes[1] == 2:
    Homeenv = "C:\\Users\\Aaron\\"
else:
    Homeenv = "C:\\Users\\akdsh\\"

main(sitedes[0])
